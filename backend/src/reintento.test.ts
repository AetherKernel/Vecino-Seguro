import { describe, expect, it } from "vitest";
import { CABECERA_ENVIO } from "../../src/lib/api/contrato";
import { crearAdaptadorApi } from "../../src/lib/registro/api";
import { esperarAQueLleguen, montar, pedir, reporteValido, T0, type Montaje } from "./pruebas/ayudas";

/** ADR-157: el servidor guardo el aviso, la respuesta se perdio y la app lo manda otra vez. */

const ENVIO = "envio-de-prueba-0001";
const MIN = 60_000;

const publicar = (m: Montaje, como: string, envio: string | null, extra: Record<string, unknown> = {}) =>
  pedir(m, "POST", "/api/reportes", {
    como,
    cuerpo: reporteValido(extra),
    cabeceras: envio === null ? {} : { [CABECERA_ENVIO]: envio },
  });

const idDe = (r: Awaited<ReturnType<typeof pedir>>) => (r.json.reporte as { id: string }).id;

describe("reintento de un envio (ADR-157)", () => {
  it("respuesta perdida: el reintento devuelve el aviso ya publicado y no guarda otro", async () => {
    const m = montar();
    const primero = await publicar(m, "ana", ENVIO);
    m.avanzar(20_000);
    // El GPS se movio un poco entre un intento y otro.
    const segundo = await publicar(m, "ana", ENVIO, { coordenada: { lat: -12.1229, lng: -77.0287 } });

    expect(primero.status).toBe(201);
    expect(segundo.status).toBe(200);
    expect(idDe(segundo)).toBe(idDe(primero));
    expect(segundo.json).toMatchObject({ ok: true, corroboro: [], reporte: { esMio: true, creadoEn: T0 } });
    expect(m.repo.reportes.size).toBe(1);
    expect(await m.repo.cabezaRegistro()).toBe(1);
  });

  it("de la app al servidor: se pierde la respuesta, se reintenta y sale publicado una sola vez", async () => {
    const m = montar();
    let perder = true;
    const app = crearAdaptadorApi({
      ahora: () => T0,
      fetchFn: async (ruta, init) => {
        const cabeceras = new Headers(init?.headers);
        cabeceras.set("x-vecino-demo", "ana");
        const respuesta = await m.app.request(ruta as string, { ...init, headers: cabeceras });
        if (perder) throw new TypeError("Failed to fetch");
        return respuesta;
      },
    });
    const aviso = { ...reporteValido(), categoria: "infraestructura" as const };
    const ana = { seudonimo: "vecino-0001", direccion: "0xana", creadoEn: T0, simulado: true };

    expect(await app.publicarReporte(aviso, ana)).toMatchObject({ ok: false, codigo: "sin_conexion" });
    expect(m.repo.reportes.size).toBe(1);
    perder = false;
    expect(await app.publicarReporte(aviso, ana)).toMatchObject({ ok: true, reporte: { esMio: true } });
    expect(m.repo.reportes.size).toBe(1);
  });

  it("dos envios a la vez: los dos reciben el mismo aviso y hay una sola fila", async () => {
    const m = montar();
    esperarAQueLleguen([m.repo], 2);
    const [a, b] = await Promise.all([publicar(m, "ana", ENVIO), publicar(m, "ana", ENVIO)]);

    expect([a.status, b.status].sort()).toEqual([200, 201]);
    expect(idDe(a)).toBe(idDe(b));
    expect(m.repo.reportes.size).toBe(1);
    expect(await m.repo.cabezaRegistro()).toBe(1);
  });

  it("con el identificador de otra persona se publica un aviso propio y no se sabe nada del ajeno", async () => {
    const m = montar();
    const deAna = await publicar(m, "ana", ENVIO);
    const deBeto = await publicar(m, "beto", ENVIO);

    expect(deBeto.status).toBe(201);
    expect(idDe(deBeto)).not.toBe(idDe(deAna));
    expect(deBeto.json).toMatchObject({ reporte: { esMio: true } });
    expect(m.repo.reportes.size).toBe(2);

    // Y si a esa persona le toca esperar, el identificador ajeno no la libra.
    const otra = await publicar(m, "beto", "envio-de-prueba-0002");
    expect(otra.json.codigo).toBe("zona_en_espera");
  });

  it.each([
    ["otro texto", { descripcion: "Otra cosa distinta" }],
    ["otra categoria", { categoria: "infraestructura" }],
    ["otra zona elegida a mano", { zonaNombreManual: "Surquillo" }],
    ["otra foto", { evidencia: { cid: "bafybeigdyrzt5sfp7udm7hu76uh7y26nf3efuylqabf3oclgtqy55fbzdi", bytes: 10 } }],
  ])("el mismo identificador con %s es un aviso distinto y espera sus 15 minutos", async (_nombre, extra) => {
    const m = montar();
    await publicar(m, "ana", ENVIO);
    const r = await publicar(m, "ana", ENVIO, extra);

    expect(r.status).toBe(429);
    expect(r.json).toMatchObject({ codigo: "zona_en_espera", proximoPermitidoEn: T0 + 15 * MIN });
    expect(m.repo.reportes.size).toBe(1);
  });

  it("sin identificador, o con otro, repetir el aviso espera como siempre", async () => {
    const m = montar();
    expect((await publicar(m, "ana", null)).status).toBe(201);
    expect((await publicar(m, "ana", null)).json.codigo).toBe("zona_en_espera");
    expect((await publicar(m, "ana", ENVIO)).json.codigo).toBe("zona_en_espera");
    expect(m.repo.reportes.size).toBe(1);
  });

  it("el reintento gasta el cupo por minuto como cualquier envio", async () => {
    const m = montar();
    const estados: number[] = [];
    for (let i = 0; i < 11; i++) estados.push((await publicar(m, "ana", ENVIO)).status);
    expect(estados).toEqual([201, ...Array<number>(9).fill(200), 429]);
  });

  it("si el aviso se borro, el mismo envio publica uno nuevo", async () => {
    const m = montar();
    const primero = await publicar(m, "ana", ENVIO);
    await pedir(m, "DELETE", `/api/reportes/${idDe(primero)}`, { como: "ana" });
    expect((await publicar(m, "ana", ENVIO)).status).toBe(201);
    expect(m.repo.reportes.size).toBe(1);
  });

  it("si guardar falla por otra causa, no se da por publicado", async () => {
    const m = montar();
    m.repo.insertarReporte = async () => {
      throw new Error("la base no responde");
    };
    const r = await publicar(m, "ana", ENVIO);
    expect(r.status).toBe(500);
    expect(r.json.ok).toBe(false);
  });

  it.each(["corto", "con espacios en medio aqui", "x".repeat(65)])("rechaza el identificador «%s»", async (envio) => {
    const m = montar();
    const r = await publicar(m, "ana", envio);
    expect(r.status).toBe(400);
    expect(m.repo.reportes.size).toBe(0);
  });
});
