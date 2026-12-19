import { describe, expect, it, vi } from "vitest";
import { crearReporte, type DependenciasFlujo, type EtapaFlujo } from "./flujo-reporte";
import type { AdaptadorRegistro } from "./registro";
import { crearAdaptadorSimulado } from "./registro/simulado";
import type { AlmacenLocal, EstadoLocal } from "./registro/local";
import type { AdaptadorEvidencia } from "./storage";
import type { Evidencia, Identidad } from "./tipos";

const AHORA = 1_754_500_000_000;
const IDENTIDAD: Identidad = {
  seudonimo: "vecino-0001",
  direccion: `0x${"a".repeat(40)}`,
  creadoEn: AHORA,
  simulado: true,
};
const CENTRO = { lat: -12.0464, lng: -77.0428 };

function almacen(): AlmacenLocal {
  let estado: EstadoLocal | null = null;
  return { cargar: () => estado, guardar: (e) => void (estado = e), limpiar: () => void (estado = null) };
}

const EVIDENCIA: Evidencia = { cid: "bafyfoto", miniatura: "data:image/jpeg;base64,AAAA", bytes: 123, simulado: true };

function deps(registro?: AdaptadorRegistro) {
  const subir = vi.fn(async () => EVIDENCIA);
  const evidencia: AdaptadorEvidencia = {
    id: "simulado",
    simulado: true,
    subir,
    urlGateway: (cid) => `ipfs://${cid}`,
  };
  const d: DependenciasFlujo = {
    registro: registro ?? crearAdaptadorSimulado({ almacen: almacen(), ahora: () => AHORA, sembrar: async () => [] }),
    evidencia,
    ahora: () => AHORA,
  };
  return { d, subir };
}

const base = (over: Partial<Parameters<typeof crearReporte>[0]> = {}) => ({
  categoria: "infraestructura" as const,
  descripcion: "  Poste sin luz  ",
  coordenada: { lat: -12.046412345, lng: -77.042845678 },
  archivo: null,
  identidad: IDENTIDAD,
  reportesPrevios: [],
  ...over,
});

describe("flujo de reporte", () => {
  it("sin foto: valida, guarda y avisa las etapas en orden", async () => {
    const { d, subir } = deps();
    const etapas: EtapaFlujo[] = [];
    const r = await crearReporte(base(), d, (e) => etapas.push(e));

    expect(r.ok).toBe(true);
    expect(etapas).toEqual(["validando", "guardando", "listo"]);
    expect(subir).not.toHaveBeenCalled();
    if (r.ok) {
      expect(r.reporte.descripcion).toBe("Poste sin luz");
      expect(r.reporte.coordenada).toEqual(CENTRO);
    }
  });

  it("con foto: la sube antes de guardar y conserva la miniatura en el reporte", async () => {
    const { d, subir } = deps();
    const etapas: EtapaFlujo[] = [];
    const archivo = new File(["x"], "foto.jpg", { type: "image/jpeg" });
    const r = await crearReporte(base({ archivo }), d, (e) => etapas.push(e));

    expect(subir).toHaveBeenCalledOnce();
    expect(etapas).toEqual(["validando", "subiendo_evidencia", "guardando", "listo"]);
    expect(r.ok && r.reporte.evidencia?.cid).toBe("bafyfoto");
    expect(r.ok && r.reporte.evidencia?.miniatura).toBe(EVIDENCIA.miniatura);
  });

  it("el limite anti-bots corta ANTES de subir la foto", async () => {
    const { d, subir } = deps();
    const archivo = new File(["x"], "foto.jpg", { type: "image/jpeg" });
    const primero = await crearReporte(base(), d);
    expect(primero.ok).toBe(true);
    if (!primero.ok) return;

    const etapas: EtapaFlujo[] = [];
    const segundo = await crearReporte(
      base({ archivo, reportesPrevios: [primero.reporte] }),
      d,
      (e) => etapas.push(e),
    );

    expect(segundo.ok).toBe(false);
    if (!segundo.ok) {
      expect(segundo.codigo).toBe("zona_en_espera");
      expect(segundo.proximoPermitidoEn).not.toBeNull();
    }
    expect(subir).not.toHaveBeenCalled();
    expect(etapas).toEqual(["validando"]);
  });

  it("lo que el registro rechaza llega tal cual, sin pasar por 'listo'", async () => {
    const registro: AdaptadorRegistro = {
      ...deps().d.registro,
      publicarReporte: async () => ({
        ok: false,
        codigo: "sin_conexion",
        mensaje: "No hay red.",
        proximoPermitidoEn: null,
      }),
    };
    const { d } = deps(registro);
    const etapas: EtapaFlujo[] = [];
    const r = await crearReporte(base(), d, (e) => etapas.push(e));

    expect(r).toEqual({ ok: false, codigo: "sin_conexion", mensaje: "No hay red.", proximoPermitidoEn: null });
    expect(etapas).not.toContain("listo");
  });

  it("si algo lanza, devuelve un error legible en lugar de romper la pantalla", async () => {
    const { d } = deps();
    d.evidencia.subir = async () => {
      throw new Error("IPFS caido");
    };
    const r = await crearReporte(base({ archivo: new File(["x"], "f.jpg") }), d);
    expect(!r.ok && r.codigo).toBe("error");
    expect(!r.ok && r.mensaje).toContain("IPFS caido");
  });
});
