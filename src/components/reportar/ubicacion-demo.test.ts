import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * "Usar ubicación de demo" pone un punto ficticio en el reporte. Solo puede ofrecerse con
 * los datos de demo activos; si no, un GPS caido deja publicar en un punto falso.
 * Se lee como texto porque el flujo necesita todos los proveedores de la app.
 */
const fuente = readFileSync(join(process.cwd(), "src/components/reportar/FlujoReporte.tsx"), "utf8");

describe("ubicacion de demo en el flujo de reporte", () => {
  it("el boton solo se dibuja con CONFIG.datosDemo", () => {
    const i = fuente.indexOf("Usar ubicación de demo");
    expect(i).toBeGreaterThan(0);
    const antes = fuente.slice(Math.max(0, i - 600), i);
    expect(antes).toMatch(/CONFIG\.datosDemo \? \(/);
  });

  it("solo hay un lugar que fija el punto ficticio y esta dentro de ese boton", () => {
    const usos = fuente.match(/setCoordenada\(UBICACION_DEMO\)/g) ?? [];
    expect(usos).toHaveLength(1);
    const i = fuente.indexOf("setCoordenada(UBICACION_DEMO)");
    expect(fuente.slice(Math.max(0, i - 400), i)).toMatch(/CONFIG\.datosDemo \? \(/);
  });

  it("sin datos de demo explica como activar el GPS", () => {
    expect(fuente).toContain("No publicamos avisos en un punto aproximado");
  });
});
