import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { Reporte } from "@/lib/tipos";
import { TarjetaReporte } from "./TarjetaReporte";

const reporte = (descripcion: string): Reporte => ({
  id: "r1",
  categoria: "infraestructura",
  descripcion,
  coordenada: { lat: -12.0464, lng: -77.0428 },
  zonaId: "z-2409_-15409",
  zonaNombre: "Cercado de Lima",
  creadoEn: 0,
  autorSeudonimo: "vecino-0001",
  contentHash: `0x${"1".repeat(64)}`,
  evidencia: null,
  registro: { secuencia: 1, hashEntrada: "0x2", hashAnterior: "0x1", registradoEn: 0, simulado: true },
  corroboraciones: 0,
  oculto: false,
  esMio: true,
  corroboradoPorMi: false,
  escalamiento: null,
  esSemilla: false,
});

describe("tarjeta de un reporte", () => {
  const html = (descripcion: string) =>
    renderToStaticMarkup(createElement(TarjetaReporte, { reporte: reporte(descripcion), onClick: () => {} }));

  it("sin texto muestra el nombre de la categoria en vez de un hueco", () => {
    expect(html("")).toContain("Infraestructura en riesgo</p>");
  });

  it("con texto muestra lo que escribio el vecino", () => {
    expect(html("Poste sin luz")).toContain("Poste sin luz</p>");
  });

  it("en el Mapa dice el tipo en una palabra, sin repetirlo si ya es el título (ADR-167)", () => {
    expect(html("Poste sin luz")).toContain(">Infraestructura</span>");
    expect(html("Poste sin luz")).not.toContain("Guardado en tu teléfono");
    expect(html("")).not.toContain(">Infraestructura</span>");
  });

  it("en «Tus avisos» dice quién lo ve", () => {
    const propia = (oculto: boolean, simulado: boolean) => {
      const base = reporte("Poste sin luz");
      const r = { ...base, oculto, registro: { ...base.registro, simulado } };
      return renderToStaticMarkup(createElement(TarjetaReporte, { reporte: r, conRegistro: true, onClick: () => {} }));
    };
    expect(propia(false, true)).toContain("Guardado en tu teléfono");
    expect(propia(false, false)).toContain("Visible para vecinos");
    // Uno en revisión ya no lo ven los vecinos (ADR-108).
    expect(propia(true, false)).not.toContain("Visible para vecinos");
  });
});
