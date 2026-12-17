import { describe, expect, it, vi } from "vitest";
import { LIMITES_API, type ReportePublico } from "../api/contrato";
import type { Identidad } from "../tipos";
import { crearAdaptadorApi, reporteDesdeApi } from "./api";

const AHORA = 1_754_500_000_000;
const IDENTIDAD: Identidad = {
  seudonimo: "vecino-0001",
  direccion: `0x${"a".repeat(40)}`,
  creadoEn: AHORA,
  simulado: true,
};

const publico = (over: Partial<ReportePublico> = {}): ReportePublico => ({
  id: "r1",
  categoria: "infraestructura",
  descripcion: "Poste sin luz",
  coordenada: { lat: -12.0464, lng: -77.0428 },
  zonaId: "z1",
  zonaNombre: "Cercado de Lima",
  creadoEn: AHORA - 1000,
  autorSeudonimo: "vecino-0002",
  contentHash: `0x${"1".repeat(64)}`,
  evidenciaCid: null,
  corroboraciones: 2,
  recompensa: { monto: 10, simbolo: "VSG", multiplicador: 1.5, estado: "otorgada", motivo: "" },
  registro: {
    secuencia: 7,
    hashEntrada: `0x${"2".repeat(64)}`,
    hashAnterior: `0x${"3".repeat(64)}`,
    registradoEn: AHORA - 1000,
    simulado: false,
  },
  esMio: false,
  corroboradoPorMi: true,
  ...over,
});

const json = (cuerpo: unknown, status = 200) =>
  new Response(JSON.stringify(cuerpo), { status, headers: { "content-type": "application/json" } });

function crear(respuesta: Response | Error) {
  const fetchFn = vi.fn<typeof fetch>(async () => {
    if (respuesta instanceof Error) throw respuesta;
    return respuesta.clone();
  });
  return { adaptador: crearAdaptadorApi({ fetchFn, ahora: () => AHORA }), fetchFn };
}

const llamada = (fetchFn: ReturnType<typeof crear>["fetchFn"]) => {
  const [url, init] = fetchFn.mock.calls[0] ?? [];
  return { url: String(url), init: init as RequestInit };
};

describe("adaptador api", () => {
  it("se declara real y ofrece los derechos ARCO", () => {
    const { adaptador } = crear(json({}));
    expect(adaptador.id).toBe("api");
    expect(adaptador.simulado).toBe(false);
    expect(adaptador.ofreceDerechosArco).toBe(true);
  });

  it("lista pidiendo la ventana maxima y el limite del contrato", async () => {
    const { adaptador, fetchFn } = crear(json({ ok: true, reportes: [publico()] }));
    const r = await adaptador.listarReportes(null);

    const { url, init } = llamada(fetchFn);
    expect(url).toBe(`/api/reportes?desde=${AHORA - LIMITES_API.ventanaListadoMaxMs}&limite=${LIMITES_API.listadoMax}`);
    expect(init.method).toBe("GET");
    expect(r.ok && r.reportes).toHaveLength(1);
  });

  it("convierte ReportePublico en Reporte sin inventar direcciones", () => {
    const r = reporteDesdeApi(publico({ evidenciaCid: "bafy123" }));
    expect(r.corroboraciones).toBe(2);
    expect(r.corroboradoPorMi).toBe(true);
    expect(r.registro.secuencia).toBe(7);
    expect(r.evidencia?.cid).toBe("bafy123");
    expect(r.evidencia?.miniatura).toBeNull();
    expect(r.esSemilla).toBe(false);
    expect("autorDireccion" in r).toBe(false);
  });

  it("ignora elementos del listado que no tienen forma de reporte", async () => {
    const { adaptador } = crear(json({ ok: true, reportes: [publico(), { x: 1 }, null] }));
    const r = await adaptador.listarReportes(null);
    expect(r.ok && r.reportes).toHaveLength(1);
  });

  it("publica solo lo que el contrato admite: nunca la miniatura ni la identidad", async () => {
    const { adaptador, fetchFn } = crear(json({ ok: true, reporte: publico({ esMio: true }), corroboro: ["a", 3, "b"] }));
    const r = await adaptador.publicarReporte(
      {
        categoria: "infraestructura",
        descripcion: "Poste sin luz",
        coordenada: { lat: -12.0464, lng: -77.0428 },
        zonaNombreManual: null,
        evidencia: { cid: "bafy", bytes: 10 },
        miniatura: "data:image/jpeg;base64,AAAA",
      },
      IDENTIDAD,
    );

    const { url, init } = llamada(fetchFn);
    expect(url).toBe("/api/reportes");
    expect(init.method).toBe("POST");
    const cuerpo = JSON.parse(String(init.body)) as Record<string, unknown>;
    expect(Object.keys(cuerpo).sort()).toEqual(
      ["categoria", "coordenada", "descripcion", "evidencia", "zonaNombreManual"].sort(),
    );
    expect(String(init.body)).not.toContain("AAAA");
    expect(String(init.body)).not.toContain(IDENTIDAD.direccion);
    expect(r.ok && r.corroboro).toEqual(["a", "b"]);
    expect(r.ok && r.reporte.esMio).toBe(true);
  });

  it("corrobora enviando la ubicacion al reporte correcto", async () => {
    const { adaptador, fetchFn } = crear(json({ ok: true, reporte: publico() }));
    const ubicacion = { lat: -12.0464, lng: -77.0428 };
    const r = await adaptador.corroborar("a/b", ubicacion, IDENTIDAD);

    const { url, init } = llamada(fetchFn);
    expect(url).toBe("/api/reportes/a%2Fb/corroboraciones");
    expect(JSON.parse(String(init.body))).toEqual({ ubicacion });
    expect(r.ok).toBe(true);
  });

  it("borra un reporte", async () => {
    const { adaptador, fetchFn } = crear(json({ ok: true }));
    const r = await adaptador.borrarReporte("r1", IDENTIDAD);
    expect(llamada(fetchFn).init.method).toBe("DELETE");
    expect(llamada(fetchFn).url).toBe("/api/reportes/r1");
    expect(r.ok).toBe(true);
  });

  it("traduce el error del servidor con su mensaje y la hora de reintento", async () => {
    const { adaptador } = crear(
      json(
        { ok: false, codigo: "zona_en_espera", mensaje: "Espera un poco.", proximoPermitidoEn: AHORA + 5000 },
        429,
      ),
    );
    const r = await adaptador.corroborar("r1", null, IDENTIDAD);
    expect(r).toEqual({ ok: false, codigo: "zona_en_espera", mensaje: "Espera un poco.", proximoPermitidoEn: AHORA + 5000 });
  });

  it("si no hay red, dice sin_conexion en lugar de lanzar", async () => {
    const { adaptador } = crear(new TypeError("fetch failed"));
    const r = await adaptador.listarReportes(null);
    expect(!r.ok && r.codigo).toBe("sin_conexion");
  });

  it("una pagina que no es JSON (sin backend) no rompe: sin_conexion con 404", async () => {
    const { adaptador } = crear(new Response("<html>404</html>", { status: 404 }));
    const r = await adaptador.listarReportes(null);
    expect(!r.ok && r.codigo).toBe("sin_conexion");
  });

  it("un 401 sin cuerpo conocido pide entrar con la cuenta", async () => {
    const { adaptador } = crear(new Response("", { status: 401 }));
    const r = await adaptador.borrarReporte("r1", IDENTIDAD);
    expect(!r.ok && r.codigo).toBe("no_autenticado");
  });

  it("una respuesta ok pero incompleta se trata como fallo, no como exito", async () => {
    const { adaptador } = crear(json({ ok: true, reportes: "no es lista" }));
    const r = await adaptador.listarReportes(null);
    expect(r.ok).toBe(false);
  });

  it("descarga mis datos", async () => {
    const datos = { ok: true, autorSeudonimo: "vecino-0001", reportes: [publico()], corroboraciones: [] };
    const { adaptador, fetchFn } = crear(json(datos));
    const r = await adaptador.misDatos();
    expect(llamada(fetchFn).url).toBe("/api/mis-datos");
    expect(r.ok && r.datos.autorSeudonimo).toBe("vecino-0001");
  });

  it("borra mis datos y devuelve los conteos", async () => {
    const { adaptador, fetchFn } = crear(json({ ok: true, reportesBorrados: 3, corroboracionesBorradas: 1 }));
    const r = await adaptador.borrarMisDatos();
    expect(llamada(fetchFn).init.method).toBe("DELETE");
    expect(r.ok && [r.reportesBorrados, r.corroboracionesBorradas]).toEqual([3, 1]);
  });
});
