import { describe, expect, it } from "vitest";
import { CABECERA_ENVIO } from "../../src/lib/api/contrato";
import { crearReporte } from "../../src/lib/flujo-reporte";
import { crearAdaptadorApi } from "../../src/lib/registro/api";
import { obtenerAdaptadorDeEvidencia } from "../../src/lib/storage";
import type { IdCategoria, Reporte } from "../../src/lib/tipos";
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

  it("de lo borrado no queda rastro: si lo borro y reintenta, se publica de nuevo, sin error", async () => {
    const m = montar();
    const primero = await publicar(m, "ana", ENVIO);
    await pedir(m, "DELETE", `/api/reportes/${idDe(primero)}`, { como: "ana" });

    expect((await publicar(m, "ana", ENVIO)).status).toBe(201);
    expect(m.repo.reportes.size).toBe(1);
    expect(m.repo.clavesDeCuota().join()).not.toContain(idDe(primero));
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

describe("reintento de punta a punta: la app contra el servidor (ADR-157)", () => {
  type Red = "bien" | "no_llega" | "se_pierde_la_respuesta";

  const ANA = { seudonimo: "vecino-0001", direccion: "0xana", creadoEn: T0, simulado: true };
  const AVISO = {
    categoria: "infraestructura" as IdCategoria,
    descripcion: " Poste sin luz ",
    coordenada: { lat: -12.12191, lng: -77.02972 },
    archivo: null as File | null,
  };

  function telefono() {
    const m = montar();
    let red: Red = "bien";
    let lista: Reporte[] = [];
    const registro = crearAdaptadorApi({
      ahora: () => T0,
      fetchFn: async (ruta, init) => {
        const cabeceras = new Headers(init?.headers);
        cabeceras.set("x-vecino-demo", "ana");
        if (red === "no_llega") throw new TypeError("Failed to fetch");
        const respuesta = await m.app.request(ruta as string, { ...init, headers: cabeceras });
        if (red === "se_pierde_la_respuesta") throw new TypeError("Failed to fetch");
        return respuesta;
      },
    });
    // El de verdad: el CID sale de los bytes de la foto, asi que el reintento manda el mismo.
    const evidencia = obtenerAdaptadorDeEvidencia();
    return {
      m,
      registro,
      publicar: (con: Red, aviso: Partial<typeof AVISO> = {}) => {
        red = con;
        return crearReporte(
          { ...AVISO, ...aviso, identidad: ANA, reportesPrevios: lista },
          { registro, evidencia, ahora: () => T0 },
        );
      },
      /** Lo que hace la app cada minuto. */
      actualizarLista: async () => {
        red = "bien";
        const r = await registro.listarReportes(ANA);
        if (!r.ok) throw new Error(r.mensaje);
        lista = r.reportes;
        return lista;
      },
      esReintento: () =>
        registro.esReintento?.({ ...AVISO, descripcion: AVISO.descripcion.trim(), zonaNombreManual: null }, ANA),
    };
  }

  it.each([
    ["sin foto", null],
    ["con foto", new File(["x"], "foto.jpg", { type: "image/jpeg" })],
  ])("la lista del telefono ya trae el aviso y el reintento termina en publicado (%s)", async (_nombre, archivo) => {
    const t = telefono();
    expect(await t.publicar("se_pierde_la_respuesta", { archivo })).toMatchObject({ ok: false, codigo: "sin_conexion" });
    const [visto] = await t.actualizarLista();
    expect(visto).toMatchObject({ esMio: true });

    const r = await t.publicar("bien", { archivo });
    expect(r).toMatchObject({ ok: true, reporte: { id: visto?.id, esMio: true } });
    expect(t.m.repo.reportes.size).toBe(1);
  });

  it.each([
    ["otro texto", { descripcion: "Un bache" }],
    ["otra categoria", { categoria: "actividad_sospechosa" as const }],
    ["otro lugar a mas de 300 m", { coordenada: { lat: -12.122, lng: -77.026 } }],
    ["otra foto", { archivo: new File(["x"], "foto.jpg", { type: "image/jpeg" }) }],
  ])("un aviso con %s en la misma zona sigue esperando sus 15 minutos", async (_nombre, cambio) => {
    const t = telefono();
    await t.publicar("se_pierde_la_respuesta");
    const espera = { ok: false, codigo: "zona_en_espera", proximoPermitidoEn: T0 + 15 * MIN };

    // Antes y despues de que la lista del telefono traiga el aviso anterior.
    expect(await t.publicar("bien", cambio)).toMatchObject(espera);
    await t.actualizarLista();
    expect(await t.publicar("bien", cambio)).toMatchObject(espera);
    expect(t.m.repo.reportes.size).toBe(1);
  });

  it("si el primero nunca llego al servidor, el reintento lo publica una sola vez", async () => {
    const t = telefono();
    expect((await t.publicar("no_llega")).ok).toBe(false);
    expect(t.m.repo.reportes.size).toBe(0);
    await t.actualizarLista();

    expect((await t.publicar("bien")).ok).toBe(true);
    expect(t.m.repo.reportes.size).toBe(1);
    expect(t.esReintento()).toBe(false);
  });

  it.each([
    ["la cuadricula de al lado", { lat: -12.12291, lng: -77.02972 }],
    ["la cuadricula de al lado, que ya es otra zona", { lat: -12.12191, lng: -77.03061 }],
  ])("respuesta perdida y el GPS pasa a %s: el reintento termina en publicado", async (_nombre, coordenada) => {
    const t = telefono();
    await t.publicar("se_pierde_la_respuesta");
    const [visto] = await t.actualizarLista();

    expect(await t.publicar("bien", { coordenada })).toMatchObject({ ok: true, reporte: { id: visto?.id } });
    expect(t.m.repo.reportes.size).toBe(1);
  });

  it("si el primero nunca llego, se publica con el punto de ahora y no con el viejo", async () => {
    const t = telefono();
    await t.publicar("no_llega");
    const r = await t.publicar("bien", { coordenada: { lat: -12.12291, lng: -77.02972 } });
    expect(r).toMatchObject({ ok: true, reporte: { coordenada: { lat: -12.123, lng: -77.03 } } });
    expect(t.m.repo.reportes.size).toBe(1);
  });

  it("si en vez de reintentar cambia la foto por otra, es otro aviso y espera", async () => {
    const t = telefono();
    const foto = (texto: string) => new File([texto], "foto.jpg", { type: "image/jpeg" });
    await t.publicar("se_pierde_la_respuesta", { archivo: foto("una") });
    await t.actualizarLista();
    expect(await t.publicar("bien", { archivo: foto("otra") })).toMatchObject({ ok: false, codigo: "zona_en_espera" });
    expect(t.m.repo.reportes.size).toBe(1);
  });

  it("tras un envio con respuesta ya no hay reintento: repetirlo espera", async () => {
    const t = telefono();
    expect((await t.publicar("bien")).ok).toBe(true);
    expect(t.esReintento()).toBe(false);
    expect(await t.publicar("bien")).toMatchObject({ ok: false, codigo: "zona_en_espera" });
    expect(t.m.repo.reportes.size).toBe(1);
  });
});
