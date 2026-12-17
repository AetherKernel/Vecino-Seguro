import { describe, expect, it } from "vitest";
import { POLITICA_RECOMPENSA } from "../antisybil";
import { CABEZA_INICIAL, HASH_ANTERIOR_INICIAL } from "./cadena-local";
import type { AlmacenLocal, EstadoLocal, ReporteLocal } from "./local";
import { crearAdaptadorSimulado } from "./simulado";
import type { Identidad } from "../tipos";

const AHORA = 1_754_500_000_000;
const MINUTO = 60_000;

const ANA: Identidad = {
  seudonimo: "vecino-0001",
  direccion: `0x${"a".repeat(40)}`,
  creadoEn: AHORA,
  simulado: true,
};
const BETO: Identidad = {
  seudonimo: "vecino-0002",
  direccion: `0x${"b".repeat(40)}`,
  creadoEn: AHORA,
  simulado: true,
};

const CENTRO = { lat: -12.0464, lng: -77.0428 };
/** ~1 km al norte: lejos de los 300 m de la regla de presencia. */
const LEJOS = { lat: -12.0374, lng: -77.0428 };

const solicitud = (over: Partial<Parameters<ReturnType<typeof crearAdaptadorSimulado>["publicarReporte"]>[0]> = {}) => ({
  categoria: "infraestructura" as const,
  descripcion: "Poste sin luz en la esquina",
  coordenada: CENTRO,
  zonaNombreManual: null,
  evidencia: null,
  ...over,
});

/** Almacen en memoria: lo que se guardo se puede inspeccionar sin navegador. */
function almacenEnMemoria(inicial: EstadoLocal | null = null) {
  let estado = inicial;
  let escrituras = 0;
  const almacen: AlmacenLocal = {
    cargar: () => estado,
    guardar: (e) => {
      estado = e;
      escrituras++;
    },
    limpiar: () => {
      estado = null;
    },
  };
  return { almacen, estado: () => estado, escrituras: () => escrituras };
}

function crear(opciones: { ahora?: () => number; inicial?: EstadoLocal | null; semillas?: boolean } = {}) {
  const memoria = almacenEnMemoria(opciones.inicial ?? null);
  const reloj = { t: AHORA };
  const adaptador = crearAdaptadorSimulado({
    almacen: memoria.almacen,
    ahora: opciones.ahora ?? (() => reloj.t),
    permitirSemillas: opciones.semillas ?? false,
    sembrar: async () => [semilla()],
  });
  return { adaptador, memoria, reloj };
}

function semilla(): ReporteLocal {
  return {
    id: "semilla-0",
    categoria: "infraestructura",
    descripcion: "Dato de demostracion",
    coordenada: CENTRO,
    zonaId: "z",
    zonaNombre: "Cercado de Lima",
    creadoEn: AHORA - 10 * MINUTO,
    autorSeudonimo: "vecino-9999",
    autorDireccion: `0x${"9".repeat(40)}`,
    contentHash: `0x${"1".repeat(64)}`,
    evidencia: null,
    registro: {
      secuencia: 1,
      hashEntrada: `0x${"2".repeat(64)}`,
      hashAnterior: HASH_ANTERIOR_INICIAL,
      registradoEn: AHORA - 10 * MINUTO,
      simulado: true,
    },
    recompensa: {
      monto: 10,
      simbolo: "VSG",
      multiplicador: 1,
      estado: "pendiente_corroboracion",
      motivo: "",
    },
    corroboradores: [],
    escalamiento: null,
    esSemilla: true,
  };
}

describe("registro simulado: publicar", () => {
  it("devuelve el reporte con comprobante marcado como simulado y como propio", async () => {
    const { adaptador } = crear();
    const r = await adaptador.publicarReporte(solicitud(), ANA);

    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.reporte.esMio).toBe(true);
    expect(r.reporte.corroboraciones).toBe(0);
    expect(r.reporte.registro.simulado).toBe(true);
    expect(r.reporte.registro.secuencia).toBe(1);
    expect(r.reporte.registro.hashAnterior).toBe(HASH_ANTERIOR_INICIAL);
    expect(r.reporte.contentHash).toMatch(/^0x[0-9a-f]{64}$/);
  });

  it("no expone la direccion del autor en lo que entrega", async () => {
    const { adaptador } = crear();
    const r = await adaptador.publicarReporte(solicitud(), ANA);
    expect(r.ok && JSON.stringify(r.reporte)).not.toContain(ANA.direccion);
  });

  it("los comprobantes forman una cadena: cada uno apunta al hash del anterior", async () => {
    const { adaptador, reloj } = crear();
    const a = await adaptador.publicarReporte(solicitud(), ANA);
    reloj.t += 20 * MINUTO;
    const b = await adaptador.publicarReporte(
      solicitud({ coordenada: LEJOS, categoria: "actividad_sospechosa" }),
      ANA,
    );

    expect(a.ok && b.ok).toBe(true);
    if (!a.ok || !b.ok) return;
    expect(b.reporte.registro.secuencia).toBe(2);
    expect(b.reporte.registro.hashAnterior).toBe(a.reporte.registro.hashEntrada);
  });

  it("trunca la coordenada antes de guardarla", async () => {
    const { adaptador } = crear();
    const r = await adaptador.publicarReporte(
      solicitud({ coordenada: { lat: -12.046412345, lng: -77.042845678 } }),
      ANA,
    );
    expect(r.ok && r.reporte.coordenada).toEqual({ lat: -12.0464, lng: -77.0428 });
  });

  it("respeta el distrito elegido a mano solo como etiqueta", async () => {
    const { adaptador } = crear();
    const r = await adaptador.publicarReporte(solicitud({ zonaNombreManual: "  Comas  " }), ANA);
    expect(r.ok && r.reporte.zonaNombre).toBe("Comas");
  });

  it("rechaza una descripcion vacia o demasiado larga", async () => {
    const { adaptador } = crear();
    const vacia = await adaptador.publicarReporte(solicitud({ descripcion: "   " }), ANA);
    const larga = await adaptador.publicarReporte(solicitud({ descripcion: "x".repeat(281) }), ANA);

    expect(vacia.ok).toBe(false);
    expect(larga.ok).toBe(false);
    if (!vacia.ok) expect(vacia.codigo).toBe("entrada_invalida");
  });

  it("aplica la espera por zona de la politica anti-Sybil y dice cuando reintentar", async () => {
    const { adaptador } = crear();
    await adaptador.publicarReporte(solicitud(), ANA);
    const segundo = await adaptador.publicarReporte(solicitud(), ANA);

    expect(segundo.ok).toBe(false);
    if (segundo.ok) return;
    expect(segundo.codigo).toBe("zona_en_espera");
    expect(segundo.proximoPermitidoEn).toBe(AHORA + POLITICA_RECOMPENSA.esperaMismaZonaMs);
  });

  it("un reporte rechazado no deja rastro en el almacen", async () => {
    const { adaptador } = crear();
    await adaptador.publicarReporte(solicitud(), ANA);
    const antes = await adaptador.listarReportes(ANA);
    await adaptador.publicarReporte(solicitud(), ANA);
    const despues = await adaptador.listarReportes(ANA);
    expect(antes.ok && despues.ok && despues.reportes.length).toBe(antes.ok ? antes.reportes.length : -1);
  });

  it("el reporte nuevo confirma el de otro vecino que vio lo mismo cerca y a tiempo", async () => {
    const { adaptador, reloj } = crear();
    const primero = await adaptador.publicarReporte(solicitud(), ANA);
    reloj.t += 5 * MINUTO;
    const segundo = await adaptador.publicarReporte(solicitud(), BETO);

    expect(primero.ok && segundo.ok).toBe(true);
    if (!primero.ok || !segundo.ok) return;
    expect(segundo.corroboro).toEqual([primero.reporte.id]);
    expect(segundo.reporte.corroboraciones).toBe(1);

    const lista = await adaptador.listarReportes(ANA);
    const delPrimero = lista.ok ? lista.reportes.find((x) => x.id === primero.reporte.id) : undefined;
    expect(delPrimero?.corroboraciones).toBe(1);
    expect(delPrimero?.recompensa.multiplicador).toBe(POLITICA_RECOMPENSA.multiplicadorCorroborado);
  });
});

describe("registro simulado: listar", () => {
  it("marca como propio solo lo de quien mira y ordena del mas nuevo al mas viejo", async () => {
    const { adaptador, reloj } = crear();
    await adaptador.publicarReporte(solicitud(), ANA);
    reloj.t += 30 * MINUTO;
    await adaptador.publicarReporte(solicitud({ coordenada: LEJOS }), BETO);

    const comoAna = await adaptador.listarReportes(ANA);
    expect(comoAna.ok).toBe(true);
    if (!comoAna.ok) return;
    expect(comoAna.reportes.map((r) => r.esMio)).toEqual([false, true]);

    const anonimo = await adaptador.listarReportes(null);
    expect(anonimo.ok && anonimo.reportes.every((r) => !r.esMio && !r.corroboradoPorMi)).toBe(true);
  });

  it("sin datos de demo, purga las semillas que el dispositivo ya habia guardado (ADR-054)", async () => {
    const guardado: EstadoLocal = { reportes: [semilla()], cabeza: CABEZA_INICIAL };
    const { adaptador, memoria } = crear({ inicial: guardado, semillas: false });

    const r = await adaptador.listarReportes(ANA);
    expect(r.ok && r.reportes).toEqual([]);
    expect(memoria.estado()?.reportes).toEqual([]);
  });

  it("con datos de demo y un dispositivo nuevo, siembra la red", async () => {
    const { adaptador } = crear({ semillas: true });
    const r = await adaptador.listarReportes(ANA);
    expect(r.ok && r.reportes.map((x) => x.id)).toEqual(["semilla-0"]);
  });

  it("sin datos de demo y un dispositivo nuevo, la red arranca vacia", async () => {
    const { adaptador } = crear({ semillas: false });
    const r = await adaptador.listarReportes(ANA);
    expect(r.ok && r.reportes).toEqual([]);
  });
});

describe("registro simulado: corroborar", () => {
  it("confirma un reporte ajeno estando cerca", async () => {
    const { adaptador } = crear();
    const p = await adaptador.publicarReporte(solicitud(), ANA);
    if (!p.ok) throw new Error("no publico");

    const r = await adaptador.corroborar(p.reporte.id, CENTRO, BETO);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.reporte.corroboraciones).toBe(1);
    expect(r.reporte.corroboradoPorMi).toBe(true);
    expect(r.reporte.recompensa.estado).toBe("otorgada");
  });

  it("rechaza al autor, a quien ya confirmo, a quien esta lejos y a quien no da ubicacion", async () => {
    const { adaptador } = crear();
    const p = await adaptador.publicarReporte(solicitud(), ANA);
    if (!p.ok) throw new Error("no publico");
    const id = p.reporte.id;

    const propio = await adaptador.corroborar(id, CENTRO, ANA);
    const lejos = await adaptador.corroborar(id, LEJOS, BETO);
    const sinGps = await adaptador.corroborar(id, null, BETO);
    await adaptador.corroborar(id, CENTRO, BETO);
    const repetido = await adaptador.corroborar(id, CENTRO, BETO);

    expect(!propio.ok && propio.codigo).toBe("es_tuyo");
    expect(!lejos.ok && lejos.codigo).toBe("demasiado_lejos");
    expect(!sinGps.ok && sinGps.codigo).toBe("sin_ubicacion");
    expect(!repetido.ok && repetido.codigo).toBe("ya_corroboraste");
  });

  it("dice que no existe un reporte que ya no esta", async () => {
    const { adaptador } = crear();
    const r = await adaptador.corroborar("no-existe", CENTRO, BETO);
    expect(!r.ok && r.codigo).toBe("no_encontrado");
  });
});

describe("registro simulado: borrar", () => {
  it("el autor borra su reporte de verdad", async () => {
    const { adaptador } = crear();
    const p = await adaptador.publicarReporte(solicitud(), ANA);
    if (!p.ok) throw new Error("no publico");

    const borrado = await adaptador.borrarReporte(p.reporte.id, ANA);
    const lista = await adaptador.listarReportes(ANA);

    expect(borrado.ok).toBe(true);
    expect(lista.ok && lista.reportes).toEqual([]);
  });

  it("otro vecino no puede borrarlo", async () => {
    const { adaptador } = crear();
    const p = await adaptador.publicarReporte(solicitud(), ANA);
    if (!p.ok) throw new Error("no publico");

    const r = await adaptador.borrarReporte(p.reporte.id, BETO);
    const lista = await adaptador.listarReportes(ANA);

    expect(!r.ok && r.codigo).toBe("prohibido");
    expect(lista.ok && lista.reportes).toHaveLength(1);
  });

  it("la cadena sigue despues de un borrado: el siguiente comprobante no repite secuencia", async () => {
    const { adaptador, reloj } = crear();
    const a = await adaptador.publicarReporte(solicitud(), ANA);
    if (!a.ok) throw new Error("no publico");
    await adaptador.borrarReporte(a.reporte.id, ANA);
    reloj.t += 20 * MINUTO;
    const b = await adaptador.publicarReporte(solicitud(), ANA);

    expect(b.ok && b.reporte.registro.secuencia).toBe(3);
  });
});

describe("registro simulado: lo que no ofrece", () => {
  it("los derechos ARCO dicen con honestidad que no aplican sin servidor", async () => {
    const { adaptador } = crear();
    const datos = await adaptador.misDatos();
    const borrar = await adaptador.borrarMisDatos();

    expect(adaptador.ofreceDerechosArco).toBe(false);
    expect(!datos.ok && datos.codigo).toBe("no_disponible");
    expect(!borrar.ok && borrar.codigo).toBe("no_disponible");
  });

  it("reiniciar la demo deja el dispositivo como nuevo", async () => {
    const { adaptador, memoria } = crear({ semillas: true });
    await adaptador.publicarReporte(solicitud(), ANA);
    await adaptador.reiniciarDemo?.();

    const lista = await adaptador.listarReportes(ANA);
    expect(lista.ok && lista.reportes.map((r) => r.id)).toEqual(["semilla-0"]);
    expect(memoria.estado()?.reportes).toHaveLength(1);
  });

  it("se declara simulado", () => {
    const { adaptador } = crear();
    expect(adaptador.id).toBe("simulado");
    expect(adaptador.simulado).toBe(true);
  });
});
