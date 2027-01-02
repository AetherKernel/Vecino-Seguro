import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CABECERA_ENVIO } from "../../src/lib/api/contrato";
import {
  anotarEnvio,
  anotarSiSalio,
  dejarBorrador,
  escribirBorrador,
  leerBorrador,
  olvidarBorrador,
  retomarBorrador,
} from "../../src/lib/borrador-reporte";
import { crearReporte, diceLoMismo, envioParaRepetir } from "../../src/lib/flujo-reporte";
import { derivarIdentidadDeCuenta } from "../../src/lib/identidad";
import { crearAdaptadorApi } from "../../src/lib/registro/api";
import { obtenerAdaptadorDeEvidencia } from "../../src/lib/storage";
import type { Coordenada, IdCategoria, Reporte } from "../../src/lib/tipos";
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

describe("reintento de punta a punta: la app contra el servidor (ADR-157, ADR-178)", () => {
  type Red = "bien" | "no_llega" | "se_pierde_la_respuesta";

  const CUENTA = "cuenta-de-ana";
  const AQUI = { lat: -12.12191, lng: -77.02972 };
  const AQUI_REDONDEADO = { lat: -12.122, lng: -77.03 };
  const A_400_M = { lat: -12.12551, lng: -77.02972 };
  const A_3_KM = { lat: -12.14891, lng: -77.02972 };
  const foto = (texto: string) => new File([texto], "foto.jpg", { type: "image/jpeg" });

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"], now: T0 });
    olvidarBorrador();
  });
  afterEach(() => vi.useRealTimers());

  /** Lo que hace Reportar, sin dibujarlo: lo escrito, el botón de abajo, salir y volver. */
  async function telefono() {
    const m = montar();
    const ana = await derivarIdentidadDeCuenta("demo:ana", T0);
    const evidencia = obtenerAdaptadorDeEvidencia();
    let red: Red = "bien";
    let lista: Reporte[] = [];
    let lugar: Coordenada = AQUI;
    let zonaManual: string | null = null;
    const registro = crearAdaptadorApi({
      fetchFn: async (ruta, init) => {
        const cabeceras = new Headers(init?.headers);
        cabeceras.set("x-vecino-demo", "ana");
        if (red === "no_llega") throw new TypeError("Failed to fetch");
        const respuesta = await m.app.request(ruta as string, { ...init, headers: cabeceras });
        if (red === "se_pierde_la_respuesta") throw new TypeError("Failed to fetch");
        return respuesta;
      },
    });
    const enPantalla = () => leerBorrador(CUENTA);
    return {
      m,
      enPantalla,
      escribir: (parte: Parameters<typeof escribirBorrador>[1]) => escribirBorrador(CUENTA, parte),
      corregirDistrito: (zona: string) => (zonaManual = zona),
      /** «Comprobar mi aviso» si se ofrece; si no, «Publicar aviso» con el punto de ahora. */
      tocarElBoton: async (con: Red) => {
        red = con;
        const { categoria, descripcion, archivo, enDuda } = enPantalla();
        if (!categoria) throw new Error("no hay nada escrito");
        const mismo = enDuda && diceLoMismo(enDuda, enPantalla()) ? envioParaRepetir(enDuda, Date.now()) : null;
        const aviso = mismo ?? { categoria, descripcion, archivo, coordenada: lugar, zonaNombreManual: zonaManual };
        const envio = crearReporte(
          { ...aviso, identidad: ana, reportesPrevios: lista },
          { registro, evidencia, ahora: () => Date.now() },
        );
        anotarEnvio(CUENTA, envio, aviso, Date.now());
        return envio;
      },
      salirYVolver: (min: number, donde: Coordenada) => {
        dejarBorrador();
        m.avanzar(min * MIN);
        vi.advanceTimersByTime(min * MIN);
        lugar = donde;
        zonaManual = null;
        retomarBorrador();
      },
      /** Lo que hace la app cada minuto. */
      actualizarLista: async () => {
        red = "bien";
        const r = await registro.listarReportes(ana);
        if (!r.ok) throw new Error(r.mensaje);
        lista = r.reportes;
        anotarSiSalio(lista);
        return lista;
      },
    };
  }

  const POSTE = { categoria: "infraestructura" as IdCategoria, descripcion: " Poste sin luz " };

  const casos = [
    ["a 400 m", A_400_M, null],
    ["a 400 m, con el distrito corregido", A_400_M, "Surquillo"],
    ["a 3 km", A_3_KM, null],
    ["a 3 km, con el distrito corregido", A_3_KM, "Surquillo"],
  ] as const;

  it.each(casos)("sí salió; vuelve %s a los 14 minutos y lo comprueba: es el mismo (V2-207)", async (_n, donde, zona) => {
    const t = await telefono();
    t.escribir(POSTE);
    if (zona) t.corregirDistrito(zona);
    expect(await t.tocarElBoton("se_pierde_la_respuesta")).toMatchObject({ ok: false, codigo: "sin_conexion" });
    t.salirYVolver(14, donde);

    const [publicado] = [...t.m.repo.reportes.values()];
    const r = await t.tocarElBoton("bien");
    expect(r).toMatchObject({ ok: true, reporte: { id: publicado?.fila.id, coordenada: AQUI_REDONDEADO, zonaNombre: zona ?? "Miraflores" } });
    expect(t.m.repo.reportes.size).toBe(1);
  });

  it.each(casos)("no había salido; vuelve %s y lo comprueba: sale uno, donde se mandó", async (_n, donde, zona) => {
    const t = await telefono();
    t.escribir(POSTE);
    if (zona) t.corregirDistrito(zona);
    await t.tocarElBoton("no_llega");
    t.salirYVolver(14, donde);
    expect(await t.tocarElBoton("bien")).toMatchObject({
      ok: true,
      reporte: { coordenada: AQUI_REDONDEADO, zonaNombre: zona ?? "Miraflores" },
    });
    expect(t.m.repo.reportes.size).toBe(1);
  });

  it.each([
    ["14 minutos", 14],
    ["16 minutos", 16],
    ["29 minutos", 29],
  ])("al volver a los %s, si la lista ya lo trae, no se ofrece publicarlo", async (_n, min) => {
    const t = await telefono();
    t.escribir(POSTE);
    t.corregirDistrito("Surquillo");
    await t.tocarElBoton("se_pierde_la_respuesta");
    t.salirYVolver(min, A_3_KM);
    const [visto] = await t.actualizarLista();
    expect(t.enPantalla().enDuda?.salio?.id).toBe(visto?.id);

    t.salirYVolver(0, A_3_KM);
    expect(t.enPantalla()).toMatchObject({ descripcion: "", categoria: null, enDuda: null });
    expect(await t.enPantalla().envio).toMatchObject({ ok: true, yaHabiaSalido: true, reporte: { id: visto?.id } });
  });

  it("un «Ya reportaste en esta zona» no borra la duda, ni con dos salidas seguidas (V2-208)", async () => {
    const t = await telefono();
    t.escribir(POSTE);
    t.corregirDistrito("Surquillo");
    await t.tocarElBoton("se_pierde_la_respuesta");
    t.salirYVolver(5, AQUI);
    // Lo cambia: es otro aviso y le toca esperar por el primero, que sí salió.
    t.escribir({ descripcion: "Poste caído" });
    expect(await t.tocarElBoton("bien")).toMatchObject({ ok: false, codigo: "zona_en_espera" });
    expect(t.enPantalla().enDuda).not.toBeNull();
    t.salirYVolver(4, A_400_M);
    expect(t.enPantalla().enDuda).not.toBeNull();

    // Lo deja como estaba: vuelve a ser el que mandó.
    t.escribir({ descripcion: "Poste sin luz" });
    t.salirYVolver(5, A_3_KM);
    expect(await t.tocarElBoton("bien")).toMatchObject({ ok: true, reporte: { zonaNombre: "Surquillo" } });
    expect(t.m.repo.reportes.size).toBe(1);
  });

  it("pasados los 15 minutos la duda sigue y ya no se ofrece comprobarlo", async () => {
    const t = await telefono();
    t.escribir(POSTE);
    await t.tocarElBoton("se_pierde_la_respuesta");
    for (const min of [16, 13]) {
      t.salirYVolver(min, A_400_M);
      const { enDuda } = t.enPantalla();
      expect(enDuda).toMatchObject({ lugar: null, salio: null });
      expect(envioParaRepetir(enDuda, Date.now())).toBeNull();
    }
  });

  it.each([
    ["sin foto", null],
    ["con foto", foto("x")],
  ])("la lista del teléfono ya trae el aviso y comprobarlo termina en publicado (%s)", async (_n, archivo) => {
    const t = await telefono();
    t.escribir({ ...POSTE, archivo });
    await t.tocarElBoton("se_pierde_la_respuesta");
    const [visto] = await t.actualizarLista();
    expect(await t.tocarElBoton("bien")).toMatchObject({ ok: true, reporte: { id: visto?.id, esMio: true } });
    expect(t.m.repo.reportes.size).toBe(1);
  });

  it.each([
    ["otro texto", { descripcion: "Un bache" }],
    ["otra categoría", { categoria: "actividad_sospechosa" as const }],
    ["otra foto", { archivo: foto("otra") }],
  ])("con %s es otro aviso y espera sus 15 minutos, esté o no el primero en la lista", async (_n, cambio) => {
    const t = await telefono();
    t.escribir({ ...POSTE, archivo: foto("una") });
    await t.tocarElBoton("se_pierde_la_respuesta");
    t.escribir(cambio);
    const espera = { ok: false, codigo: "zona_en_espera", proximoPermitidoEn: T0 + 15 * MIN };
    expect(await t.tocarElBoton("bien")).toMatchObject(espera);
    await t.actualizarLista();
    expect(await t.tocarElBoton("bien")).toMatchObject(espera);
    expect(t.m.repo.reportes.size).toBe(1);
  });

  it("comprobarlo dos veces sin respuesta tampoco publica dos", async () => {
    const t = await telefono();
    t.escribir(POSTE);
    for (let i = 0; i < 3; i++) {
      expect(await t.tocarElBoton("se_pierde_la_respuesta")).toMatchObject({ ok: false });
      t.salirYVolver(14, A_400_M);
    }
    expect((await t.tocarElBoton("bien")).ok).toBe(true);
    expect(t.m.repo.reportes.size).toBe(1);
  });

  it("tras un envío con respuesta no queda nada que repetir, y el mismo aviso espera", async () => {
    const t = await telefono();
    t.escribir(POSTE);
    expect((await t.tocarElBoton("bien")).ok).toBe(true);
    expect(t.enPantalla()).toMatchObject({ descripcion: "", enDuda: null });
    olvidarBorrador();
    t.escribir(POSTE);
    expect(await t.tocarElBoton("bien")).toMatchObject({ ok: false, codigo: "zona_en_espera" });
    expect(t.m.repo.reportes.size).toBe(1);
  });
});
