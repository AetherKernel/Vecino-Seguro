import { describe, expect, it, vi } from "vitest";
import { CIRCULO_API } from "../../src/lib/api/contrato";
import { LIMITES_TASA, MEMORIA_AVISOS_MS } from "./config";
import { crearCuposEnMemoria } from "./http/cupos";
import { crearMemoriaCorta } from "./http/memoria-corta";
import { montar, pedir, reporteValido, T0, type Montaje } from "./pruebas/ayudas";

/** Muchos vecinos detras de una misma IP: datos moviles, un edificio, un mercado (ADR-155). */

const IP = "203.0.113.200";
const TELEFONOS = 200;
const TOKEN = { [CIRCULO_API.cabeceraEscritura]: Buffer.alloc(32, 7).toString("base64url") };
const SOBRE = { iv: "AAAAAAAAAAAAAAAA", datos: "c29icmUtY2lmcmFkbw", ttlSegundos: 300 };
const telefonos = Array.from({ length: TELEFONOS }, (_, i) => `telefono-${i.toString()}`);
const vinculo = (telefono: string, persona: number) => `vinculo-${telefono}-${persona.toString()}`;

const conSismos = () => montar({ peticion: () => Promise.resolve(Response.json([])) });
const sinRechazos = (respuestas: Array<{ status: number }>) =>
  expect([...new Set(respuestas.map((r) => r.status))]).toEqual([200]);

const leer = (m: Montaje, como?: string, ruta = "/api/reportes") => pedir(m, "GET", ruta, { como, ip: IP });

describe("200 telefonos detras de una IP", { timeout: 30_000 }, () => {
  it.each([
    ["sin sesion", () => undefined],
    ["con sesion", (t: string) => t],
  ])("%s, todos leen avisos y sismos a la vez, y el minuto sigue, sin un rechazo", async (_caso, como) => {
    const m = conSismos();
    const preguntas = vi.spyOn(m.repo, "versionDeReportes");
    sinRechazos(await Promise.all(telefonos.flatMap((t) => [leer(m, como(t)), leer(m, como(t), "/api/sismos")])));
    expect(preguntas).toHaveBeenCalledTimes(1);

    // Cada uno vuelve a la app dos veces mas en el mismo minuto.
    m.avanzar(20_000);
    sinRechazos(await Promise.all(telefonos.flatMap((t) => [leer(m, como(t)), leer(m, como(t), "/api/sismos")])));
    m.avanzar(20_000);
    sinRechazos(await Promise.all(telefonos.map((t) => leer(m, como(t)))));
  });

  it("con el Circulo abierto, viendo a tres personas y compartiendo con tres, un minuto entero sin un rechazo", async () => {
    const m = conSismos();
    const personas = [0, 1, 2];
    for (const t of telefonos) {
      for (const p of personas) {
        await m.repo.registrarInvitacion(vinculo(t, p), T0 + 3_600_000, T0);
      }
    }
    for (let ronda = 0; ronda < 3; ronda += 1) {
      for (const t of telefonos) {
        const pedidos = personas.flatMap((p) => {
          const ruta = `/api/circulo/${vinculo(t, p)}`;
          return [
            pedir(m, "PUT", ruta, { como: t, ip: IP, cuerpo: SOBRE, cabeceras: TOKEN }),
            pedir(m, "GET", ruta, { como: t, ip: IP }),
          ];
        });
        if (ronda === 0) pedidos.push(leer(m, t), leer(m, t, "/api/sismos"), leer(m, t, "/api/consentimiento"));
        sinRechazos(await Promise.all(pedidos));
      }
      m.avanzar(19_000);
    }
  });
});

describe("un solo abusador", { timeout: 30_000 }, () => {
  it("con sesion se frena en su cupo, y quienes comparten su IP no lo notan", async () => {
    const m = conSismos();
    const estados: number[] = [];
    for (let i = 0; i < 12_000; i += 1) estados.push((await leer(m, "abusador")).status);
    expect(estados.filter((e) => e === 200)).toHaveLength(LIMITES_TASA.lectura.sesion);
    expect(estados.at(-1)).toBe(429);
    sinRechazos(await Promise.all(telefonos.map((t) => leer(m, t))));
    expect((await leer(m)).status).toBe(200);
  });

  it("sin sesion se frena por IP; quien tiene sesion en esa IP sigue leyendo, y pasado el minuto vuelve", async () => {
    const m = conSismos();
    for (let i = 0; i < LIMITES_TASA.lectura.ip; i += 1) await leer(m);
    const frenado = await leer(m);
    expect(frenado.status).toBe(429);
    expect(frenado.json).toMatchObject({ codigo: "limite_tasa", proximoPermitidoEn: T0 + LIMITES_TASA.ventanaMs });
    expect((await leer(m, undefined, "/api/sismos")).status).toBe(429);
    expect((await leer(m, "ana")).status).toBe(200);
    m.avanzar(LIMITES_TASA.ventanaMs);
    expect((await leer(m)).status).toBe(200);
  });

  it("muchas sesiones desde una IP tienen un tope entre todas", async () => {
    const m = conSismos();
    const porSesion = LIMITES_TASA.lectura.sesion;
    const cuentas = LIMITES_TASA.conSesion.ip / porSesion;
    for (let i = 0; i < Math.ceil(cuentas); i += 1) {
      for (let j = 0; j < porSesion; j += 1) await leer(m, `cuenta-${i.toString()}`);
    }
    expect((await leer(m, "otra-cuenta")).status).toBe(429);
  });

  it("si insiste en publicar, no les gasta el cupo de publicar a quienes comparten su IP", async () => {
    const m = montar();
    const publicar = (como: string) => pedir(m, "POST", "/api/reportes", { como, ip: IP, cuerpo: reporteValido() });
    for (let i = 0; i < 100; i += 1) await publicar("abusador");
    expect((await publicar("abusador")).json).toMatchObject({ codigo: "limite_tasa" });
    expect((await publicar("vecina")).json).not.toMatchObject({ codigo: "limite_tasa" });
  });

  it("publicar, confirmar y denunciar conservan su tope por IP, aunque sean cuentas distintas", async () => {
    expect(LIMITES_TASA.publicar).toEqual({ sesion: 10, ip: 30 });
    expect(LIMITES_TASA.corroborar).toEqual({ sesion: 20, ip: 60 });
    expect(LIMITES_TASA.denunciar).toEqual({ sesion: 10, ip: 30 });
    const m = montar();
    for (let i = 0; i < 30; i += 1) {
      await pedir(m, "POST", "/api/reportes", { como: `cuenta-${i.toString()}`, ip: IP, cuerpo: reporteValido() });
    }
    const r = await pedir(m, "POST", "/api/reportes", { como: "cuenta-31", ip: IP, cuerpo: reporteValido() });
    expect(r.json).toMatchObject({ codigo: "limite_tasa" });
  });
});

describe("la lista de avisos guardada un momento", () => {
  const publicar = (m: Montaje, como: string) => pedir(m, "POST", "/api/reportes", { como, cuerpo: reporteValido() });
  const ids = async (m: Montaje, como?: string, extra = "") =>
    ((await leer(m, como, `/api/reportes${extra}`)).json.reportes as Array<{ id: string; esMio: boolean }>);

  it("cada quien ve lo suyo aunque la lista guardada sea la misma", async () => {
    const m = montar();
    await publicar(m, "ana");
    const listar = vi.spyOn(m.repo, "listarReportes");
    expect((await ids(m, "ana"))[0]?.esMio).toBe(true);
    expect((await ids(m, "beto"))[0]?.esMio).toBe(false);
    expect((await ids(m))[0]?.esMio).toBe(false);
    expect(listar).toHaveBeenCalledTimes(1);
  });

  it("pasado ese momento pregunta si algo cambio, y solo entonces relee la lista (ADR-164)", async () => {
    const m = montar();
    const id = ((await publicar(m, "ana")).json.reporte as { id: string }).id;
    const listar = vi.spyOn(m.repo, "listarReportes");
    const version = vi.spyOn(m.repo, "versionDeReportes").mockResolvedValue("1");
    await ids(m);
    for (let i = 0; i < 3; i += 1) {
      m.avanzar(MEMORIA_AVISOS_MS);
      expect(await ids(m)).toHaveLength(1);
    }
    // Cuatro preguntas, y una mas al terminar la unica lectura.
    expect(version).toHaveBeenCalledTimes(5);
    expect(listar).toHaveBeenCalledTimes(1);

    // Borrado por otra instancia: se nota al mismo tiempo que antes.
    await m.repo.borrarReporte(id, (await m.repo.obtenerReporte(id))?.autorDireccion ?? "", T0);
    version.mockResolvedValue("2");
    m.avanzar(MEMORIA_AVISOS_MS);
    expect(await ids(m)).toHaveLength(0);
    // Quitar un aviso no necesita leer ninguno.
    expect(listar).toHaveBeenCalledTimes(1);
  });

  it("publicar y borrar se ven en la lectura siguiente", async () => {
    const m = montar();
    expect(await ids(m)).toHaveLength(0);
    const id = ((await publicar(m, "ana")).json.reporte as { id: string }).id;
    expect(await ids(m)).toHaveLength(1);
    await pedir(m, "DELETE", `/api/reportes/${id}`, { como: "ana" });
    expect(await ids(m)).toHaveLength(0);
  });

  it("lo que cambio por otra instancia se ve con `reciente=1` y sesion", async () => {
    const m = montar();
    const id = ((await publicar(m, "ana")).json.reporte as { id: string }).id;
    expect(await ids(m)).toHaveLength(1);
    // Como si lo atendiera otra instancia: cambia la base sin pasar por esta app.
    await m.repo.borrarReporte(id, (await m.repo.obtenerReporte(id))?.autorDireccion ?? "", T0);
    expect(await ids(m, undefined, "?reciente=1")).toHaveLength(1);
    expect(await ids(m, "ana", "?reciente=1")).toHaveLength(0);
    expect(await ids(m)).toHaveLength(0);
  });

  it("`desde` y `limite` se aplican sobre lo guardado", async () => {
    const m = montar();
    await publicar(m, "ana");
    m.avanzar(60_000);
    await pedir(m, "POST", "/api/reportes", {
      como: "beto",
      cuerpo: reporteValido({ coordenada: { lat: -12.05, lng: -77.1 } }),
    });
    expect(await ids(m)).toHaveLength(2);
    expect(await ids(m, undefined, "?limite=1")).toEqual((await ids(m)).slice(0, 1));
    expect(await ids(m, undefined, `?desde=${(T0 + 1).toString()}`)).toHaveLength(1);
  });

  it("no guarda una lectura que empezo antes de un cambio, ni un fallo", async () => {
    let soltar = (_valor: string) => {};
    const leerBase = vi
      .fn<() => Promise<string>>()
      .mockImplementationOnce(() => new Promise((resolver) => (soltar = resolver)))
      .mockResolvedValueOnce("nueva");
    const memoria = crearMemoriaCorta(leerBase, 1_000, () => 0);
    const vieja = memoria.leer();
    memoria.olvidar();
    // Muchos publican a la vez: todos esperan la misma lectura siguiente, que empieza al terminar la actual.
    const tras = [memoria.leer(), memoria.leer()];
    memoria.olvidar();
    tras.push(memoria.leer());
    expect(leerBase).toHaveBeenCalledTimes(1);
    soltar("vieja");
    expect(await vieja).toBe("vieja");
    expect(await Promise.all(tras)).toEqual(["nueva", "nueva", "nueva"]);
    expect(await memoria.leer()).toBe("nueva");
    expect(leerBase).toHaveBeenCalledTimes(2);

    // Quien esperaba la actual cambia algo y pregunta en cuanto le llega, justo cuando otros esperan la siguiente.
    let enCurso = 0;
    let aLaVez = 0;
    const lenta = crearMemoriaCorta(
      async () => {
        aLaVez = Math.max(aLaVez, (enCurso += 1));
        await new Promise((listo) => setTimeout(listo, 1));
        enCurso -= 1;
      },
      1_000,
      () => 0,
    );
    const encadenada = lenta.leer().then(() => (lenta.olvidar(), lenta.leer()));
    lenta.olvidar();
    await Promise.all([encadenada, lenta.leer()]);
    expect(aLaVez).toBe(1);

    const falla = crearMemoriaCorta(
      vi.fn<() => Promise<string>>().mockRejectedValueOnce(new Error("x")).mockResolvedValueOnce("bien"),
      1_000,
      () => 0,
    );
    await expect(falla.leer()).rejects.toThrow("x");
    expect(await falla.leer()).toBe("bien");
  });
});

it("los cupos en memoria empiezan de cero en cada ventana", () => {
  const gastar = crearCuposEnMemoria(1_000);
  expect([gastar("a", 2, 0), gastar("a", 2, 10), gastar("a", 2, 20), gastar("b", 2, 20)]).toEqual([null, null, 1_000, null]);
  expect(gastar("a", 2, 1_000)).toBeNull();
});
