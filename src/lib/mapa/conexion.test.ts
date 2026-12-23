import { describe, expect, it } from "vitest";
import { conexionLenta, puedePrecargar } from "./conexion";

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

  it("solo se precarga con 4G y sin ahorro de datos", () => {
    expect(puedePrecargar({ effectiveType: "4g" })).toBe(true);
    expect(puedePrecargar({ effectiveType: "4g", saveData: true })).toBe(false);
    expect(puedePrecargar({ effectiveType: "3g" })).toBe(false);
  });
});
