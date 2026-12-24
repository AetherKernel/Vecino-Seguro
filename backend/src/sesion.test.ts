import { readFileSync } from "node:fs";
import { encode } from "@auth/core/jwt";
import { describe, expect, it } from "vitest";
import { derivarIdentidadDeCuenta } from "../../src/lib/identidad";
import { cargarConfig, ErrorConfiguracion } from "./config";
import { NOMBRES_COOKIE_SESION } from "./http/sesion";
import { montar, pedir, SECRETO, T0 } from "./pruebas/ayudas";

const [SEGURA, PLANA] = NOMBRES_COOKIE_SESION;

/** Genera la cookie igual que Auth.js: JWE con la sal igual al nombre de la cookie. */
const token = (sub: string, nombre: string, secreto = SECRETO) =>
  encode({ token: { sub, name: "Ana", email: "ana@ejemplo.pe" }, secret: secreto, salt: nombre, maxAge: 3600 });

const sesionSinDemo = () => montar({ config: { sesionDemo: false } });

async function aliasEsperado(sub: string): Promise<string> {
  return (await derivarIdentidadDeCuenta(sub, T0)).seudonimo;
}

describe("sesion por cookie de Auth.js", () => {
  it("lee __Secure-authjs.session-token y deriva el mismo alias que el cliente", async () => {
    const m = sesionSinDemo();
    const jwt = await token("google-123", SEGURA);
    const r = await pedir(m, "GET", "/api/mis-datos", { cabeceras: { cookie: `${SEGURA}=${jwt}` } });
    expect(r.status).toBe(200);
    expect(r.json.autorSeudonimo).toBe(await aliasEsperado("google-123"));
  });

  it("lee tambien authjs.session-token (http local)", async () => {
    const m = sesionSinDemo();
    const jwt = await token("google-456", PLANA);
    const r = await pedir(m, "GET", "/api/mis-datos", { cabeceras: { cookie: `otra=1; ${PLANA}=${jwt}; mas=2` } });
    expect(r.status).toBe(200);
    expect(r.json.autorSeudonimo).toBe(await aliasEsperado("google-456"));
  });

  it("reune las cookies partidas .0, .1, ...", async () => {
    const m = sesionSinDemo();
    const jwt = await token("google-789", SEGURA);
    const mitad = Math.floor(jwt.length / 2);
    const cookie = `${SEGURA}.1=${jwt.slice(mitad)}; ${SEGURA}.0=${jwt.slice(0, mitad)}`;
    const r = await pedir(m, "GET", "/api/mis-datos", { cabeceras: { cookie } });
    expect(r.status).toBe(200);
    expect(r.json.autorSeudonimo).toBe(await aliasEsperado("google-789"));
  });

  it("la misma cuenta tiene el mismo autor entre peticiones: el reporte sigue siendo suyo", async () => {
    const m = sesionSinDemo();
    const jwt = await token("google-123", SEGURA);
    const cabeceras = { cookie: `${SEGURA}=${jwt}` };
    const creado = await pedir(m, "POST", "/api/reportes", {
      cabeceras,
      cuerpo: { categoria: "infraestructura", descripcion: "Poste caido", coordenada: { lat: -12.1, lng: -77 }, zonaNombreManual: null, evidencia: null },
    });
    expect(creado.status).toBe(201);
    const lista = await pedir(m, "GET", "/api/reportes", { cabeceras });
    expect((lista.json.reportes as Array<{ esMio: boolean }>)[0]?.esMio).toBe(true);
  });

  it("rechaza un secreto distinto, una sal distinta, un token manipulado y basura", async () => {
    const m = sesionSinDemo();
    const buenoDeOtro = await token("x", SEGURA, "otro-secreto-completamente-distinto-123456");
    const salEquivocada = await token("x", PLANA); // firmado como authjs.session-token
    const bueno = await token("x", SEGURA);

    for (const cookie of [
      `${SEGURA}=${buenoDeOtro}`,
      `${SEGURA}=${salEquivocada}`,
      `${SEGURA}=${bueno.slice(0, -4)}AAAA`,
      `${SEGURA}=no-es-un-jwt`,
      `${SEGURA}=`,
    ]) {
      const r = await pedir(m, "GET", "/api/mis-datos", { cabeceras: { cookie } });
      expect(r.status, cookie.slice(0, 40)).toBe(401);
    }
  });

  it("rechaza un token vencido", async () => {
    const m = sesionSinDemo();
    const vencido = await encode({ token: { sub: "x" }, secret: SECRETO, salt: SEGURA, maxAge: -120 });
    const r = await pedir(m, "GET", "/api/mis-datos", { cabeceras: { cookie: `${SEGURA}=${vencido}` } });
    expect(r.status).toBe(401);
  });

  it("un token sin sub no es una sesion", async () => {
    const m = sesionSinDemo();
    const sinSub = await encode({ token: { name: "Ana" }, secret: SECRETO, salt: SEGURA, maxAge: 3600 });
    const r = await pedir(m, "GET", "/api/mis-datos", { cabeceras: { cookie: `${SEGURA}=${sinSub}` } });
    expect(r.status).toBe(401);
  });
});

describe("sesion demo", () => {
  it("con SESION_DEMO=1 acepta x-vecino-demo; con un id invalido, no", async () => {
    const m = montar();
    expect((await pedir(m, "GET", "/api/mis-datos", { como: "ana" })).status).toBe(200);
    expect((await pedir(m, "GET", "/api/mis-datos", { como: "a b;c" })).status).toBe(401);
    expect((await pedir(m, "GET", "/api/mis-datos", { como: "a".repeat(65) })).status).toBe(401);
  });

  it("sin SESION_DEMO la cabecera no vale nada", async () => {
    const m = sesionSinDemo();
    expect((await pedir(m, "GET", "/api/mis-datos", { como: "ana" })).status).toBe(401);
  });

  it("dos ids demo son dos vecinos distintos", async () => {
    const m = montar();
    const a = await pedir(m, "GET", "/api/mis-datos", { como: "ana" });
    const b = await pedir(m, "GET", "/api/mis-datos", { como: "beto" });
    expect(a.json.autorSeudonimo).not.toBe(b.json.autorSeudonimo);
  });
});

describe("configuracion", () => {
  it("se niega a arrancar con SESION_DEMO=1 en Cloud Run, en Vercel o en produccion", () => {
    expect(() => cargarConfig({ SESION_DEMO: "1", K_SERVICE: "vecino-api" })).toThrow(ErrorConfiguracion);
    expect(() => cargarConfig({ SESION_DEMO: "1", VERCEL: "1", NODE_ENV: "development" })).toThrow(/VERCEL/);
    expect(() => cargarConfig({ SESION_DEMO: "1", NODE_ENV: "production" })).toThrow(ErrorConfiguracion);
    expect(() => cargarConfig({ SESION_DEMO: "1", AUTH_SECRET: "x".repeat(32), K_SERVICE: "a" })).toThrow(/SESION_DEMO/);
  });

  it("acepta la sesion demo en local y exige AUTH_SECRET si no hay demo", () => {
    expect(cargarConfig({ SESION_DEMO: "1" }).sesionDemo).toBe(true);
    expect(() => cargarConfig({})).toThrow(/AUTH_SECRET/);
    expect(() => cargarConfig({ AUTH_SECRET: "  " })).toThrow(/Falta AUTH_SECRET/);
    // Auth.js no recorta: con espacios serian dos claves distintas.
    expect(() => cargarConfig({ AUTH_SECRET: `${"s".repeat(32)}\n` })).toThrow(/espacios/);
    expect(() => cargarConfig({ AUTH_SECRET: `${"s".repeat(32)}\n` })).not.toThrow(/sss/);
    expect(cargarConfig({ AUTH_SECRET: "s".repeat(32), K_SERVICE: "a", NODE_ENV: "production" })).toMatchObject({
      sesionDemo: false,
      authSecret: "s".repeat(32),
    });
  });

  it("el entorno de la API en docker compose arranca sobre el NODE_ENV de la imagen", () => {
    const leer = (ruta: string) => readFileSync(new URL(`../../${ruta}`, import.meta.url), "utf8");
    const deLaImagen = /ENV NODE_ENV=(\S+)/.exec(leer("backend/Dockerfile"))?.[1];
    const servicio = /\n  api:\n([\s\S]*?)\nvolumes:/.exec(leer("docker-compose.yml").replace(/\r/g, ""))?.[1] ?? "";
    const delCompose = Object.fromEntries(
      [...servicio.matchAll(/^ {6}([A-Z_]+): "?([^"\n]+)"?$/gm)].map((m) => [m[1], m[2]]),
    );
    expect(cargarConfig({ NODE_ENV: deLaImagen, ...delCompose }).sesionDemo).toBe(true);
  });
});
