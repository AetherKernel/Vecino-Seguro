import { describe, expect, it } from "vitest";
import { conexionLenta, puedeAdelantarAlTocar, puedePrecargar } from "./conexion";

describe("conexión y mapa", () => {
  it("ahorro de datos o 2G/3G es lenta; 4G no", () => {
    expect(conexionLenta({ saveData: true, effectiveType: "4g" })).toBe(true);
    for (const t of ["slow-2g", "2g", "3g"])
      expect(conexionLenta({ effectiveType: t }), t).toBe(true);
    expect(conexionLenta({ effectiveType: "4g" })).toBe(false);
  });

  it("sin dato del navegador no se llama lenta, pero tampoco se adelantan descargas", () => {
    expect(conexionLenta(null)).toBe(false);
    expect(puedePrecargar(null)).toBe(false);
    expect(puedePrecargar({})).toBe(false);
  });

  it("solo se precarga sin pedirlo si el navegador confirma wifi o cable y no hay ahorro de datos", () => {
    expect(puedePrecargar({ type: "wifi", effectiveType: "4g" })).toBe(true);
    expect(puedePrecargar({ type: "ethernet" })).toBe(true);
    expect(puedePrecargar({ type: "wifi", saveData: true })).toBe(false);
    // Datos móviles, o un navegador que no lo dice: no se gasta un solo byte por adelantado.
    expect(puedePrecargar({ type: "cellular", effectiveType: "4g" })).toBe(false);
    expect(puedePrecargar({ effectiveType: "4g" })).toBe(false);
    expect(puedePrecargar({ effectiveType: "3g" })).toBe(false);
  });

  it("al tocar «Mapa» se adelanta la descarga salvo con conexión lenta o ahorro de datos", () => {
    expect(puedeAdelantarAlTocar(null)).toBe(true);
    expect(puedeAdelantarAlTocar({ type: "cellular", effectiveType: "4g" })).toBe(true);
    expect(puedeAdelantarAlTocar({ effectiveType: "3g" })).toBe(false);
    expect(puedeAdelantarAlTocar({ saveData: true })).toBe(false);
  });
});
