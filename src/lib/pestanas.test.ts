import { describe, expect, it } from "vitest";
import { ladoDeEntrada, RUTAS_PESTANAS } from "./pestanas";

describe("de qué lado entra cada pantalla (ADR-143)", () => {
  it("sigue el orden de la barra, y al revés entra por el otro lado", () => {
    for (let i = 1; i < RUTAS_PESTANAS.length; i++) {
      expect(ladoDeEntrada(RUTAS_PESTANAS[i - 1]!, RUTAS_PESTANAS[i]!)).toBe(1);
      expect(ladoDeEntrada(RUTAS_PESTANAS[i]!, RUTAS_PESTANAS[i - 1]!)).toBe(-1);
    }
    expect(ladoDeEntrada("/", "/cuenta")).toBe(1);
  });

  it("lo que no es pestaña va después de Cuenta; entre dos de ellas no se mueve de lado", () => {
    expect(ladoDeEntrada("/cuenta", "/acerca")).toBe(1);
    expect(ladoDeEntrada("/privacidad", "/cuenta")).toBe(-1);
    expect(ladoDeEntrada("/privacidad", "/terminos")).toBe(0);
  });
});
