import { randomBytes } from "node:crypto";
import { encode } from "@auth/core/jwt";
import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { VERSION_TERMINOS, type RespuestaListarReportes, type RespuestaSalud } from "../../../src/lib/api/contrato";
import { reporteValido, SECRETO } from "../pruebas/ayudas";
import { crearManejadorDeFuncion, POOL_FUNCIONES } from "../serverless";
import { aplicarMigraciones } from "./migraciones";
import { crearRepositorioPostgres } from "./postgres";
import { CARPETA_MIGRACIONES, exigirBaseDePruebas, URL_PRUEBAS, urlAgrupada } from "./pruebas-bd";
import { verificarCadena } from "./registro";

/**
 * La API por la conexion agrupada de Neon (PgBouncer en modo transaccion), como en Ensayo (ADR-124). El
 * agrupador no acepta `search_path` en la URL, asi que en vez de un esquema usa una BASE propia, que crea
 * y borra por la conexion directa. Solo corre si DATABASE_URL_PRUEBAS es de Neon.
 */
const AGRUPADA = urlAgrupada(URL_PRUEBAS);
const COOKIE = "authjs.session-token";

function conBase(urlConexion: string, base: string): string {
  const url = new URL(urlConexion);
  url.pathname = `/${base}`;
  return url.toString();
}

async function administrar(sql: string): Promise<void> {
  const cliente = new pg.Client({ connectionString: URL_PRUEBAS });
  await cliente.connect();
  try {
    await cliente.query(sql);
  } finally {
    await cliente.end();
  }
}

describe.skipIf(!AGRUPADA)("API por la conexion agrupada de Neon", () => {
  const base = `vs_prueba_${randomBytes(6).toString("hex")}`;
  const pools: pg.Pool[] = [];
  let creada = false;
  let url = "";

  beforeAll(async () => {
    exigirBaseDePruebas(URL_PRUEBAS ?? "", process.env);
    await administrar(`CREATE DATABASE ${base}`);
    creada = true;
    await aplicarMigraciones(conBase(URL_PRUEBAS ?? "", base), CARPETA_MIGRACIONES);
    url = conBase(AGRUPADA ?? "", base);
  });

  afterAll(async () => {
    await Promise.all(pools.map((p) => p.end()));
    if (creada) await administrar(`DROP DATABASE ${base} WITH (FORCE)`);
  });

  const guardar = (pool: pg.Pool) => void pools.push(pool);

  it("salud, consentimiento, publicar y leer con la cookie de Auth.js", async () => {
    const atender = crearManejadorDeFuncion({
      env: { AUTH_SECRET: SECRETO, DATABASE_URL: url },
      alCrearPool: guardar,
      log: () => {},
    });
    const token = await encode({ token: { sub: "google-prueba" }, secret: SECRETO, salt: COOKIE, maxAge: 600 });
    const pedir = (metodo: string, ruta: string, cuerpo?: unknown) =>
      atender(
        new Request(`https://ensayo.test${ruta}`, {
          method: metodo,
          headers: { cookie: `${COOKIE}=${token}`, "content-type": "application/json" },
          body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
        }),
      );

    expect(((await (await pedir("GET", "/api/salud")).json()) as RespuestaSalud).baseDeDatos).toBe(true);
    const terminos = { versionTerminos: VERSION_TERMINOS, notificaciones: false, correoNovedades: false };
    expect((await pedir("PUT", "/api/consentimiento", terminos)).status).toBe(200);
    expect((await pedir("POST", "/api/reportes", reporteValido())).status).toBe(201);
    const lista = (await (await pedir("GET", "/api/reportes")).json()) as RespuestaListarReportes;
    expect(lista.reportes).toHaveLength(1);
    expect(lista.reportes[0]?.esMio).toBe(true);
  });

  it("dos instancias escriben a la vez y la cadena no se bifurca: el candado funciona tras el agrupador", async () => {
    // Desde fuera de la region cada consulta tarda mas: aqui se mide el candado, no la espera.
    const abrir = () =>
      crearRepositorioPostgres({ urlConexion: url, ...POOL_FUNCIONES, esperaConexionMs: 60_000, alCrearPool: guardar });
    const [a, b] = [abrir(), abrir()];
    const antes = await a.cabezaRegistro();
    const ahora = Date.now();
    await Promise.all(
      Array.from({ length: 12 }, (_, i) =>
        (i % 2 ? a : b).insertarReporte(
          {
            id: `agrupada-${i}`,
            categoria: "infraestructura",
            descripcion: "Dato inventado para la prueba",
            coordenada: { lat: -12.046, lng: -77.043 },
            zonaId: "z-2409_-15409",
            zonaNombre: "Cercado de Lima",
            creadoEn: ahora,
            autorDireccion: `0x${"a1".repeat(20)}`,
            autorSeudonimo: "vecino-0001",
            contentHash: `0x${i.toString(16).padStart(64, "0")}`,
            evidenciaCid: null,
            evidenciaBytes: null,
          },
          ahora,
        ),
      ),
    );
    const entradas = await b.listarRegistro({ desde: 1, limite: 1000 });
    expect(entradas).toHaveLength(antes + 12);
    expect(verificarCadena(entradas)).toEqual({ valida: true, revisadas: antes + 12 });
  });
});
