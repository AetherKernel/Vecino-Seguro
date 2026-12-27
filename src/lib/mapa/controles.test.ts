import { describe, expect, it } from "vitest";
import { controlesEnFila } from "./controles";

describe("controlesEnFila (V2-022)", () => {
  it("el mapa de 400 px con la letra normal deja los controles en columna", () => {
    expect(controlesEnFila(400, 16)).toBe(false);
    expect(controlesEnFila(640, 16)).toBe(false);
  });

  it("un teléfono acostado (mapa de ~226 px) los pone en fila", () => {
    expect(controlesEnFila(226, 16)).toBe(true);
  });

  it("con la letra al 200 % un mapa de 380 px ya no deja sitio a la columna", () => {
    expect(controlesEnFila(380, 32)).toBe(true);
    expect(controlesEnFila(500, 32)).toBe(false);
  });

  it("a 360×640 (mapa de 319 px) la fila única deja sitio a la columna; a 320×568, no (ADR-154)", () => {
    expect(controlesEnFila(319, 16, 360)).toBe(false);
    expect(controlesEnFila(283, 16, 320)).toBe(true);
  });

  it("si la fecha baja a una segunda fila, van abajo: la columna arranca donde termina una sola", () => {
    expect(controlesEnFila(500, 32, 448)).toBe(true);
    expect(controlesEnFila(500, 32, 449)).toBe(false);
  });

  it("una raíz ilegible cae a 16 px", () => {
    expect(controlesEnFila(400, Number.NaN)).toBe(false);
    expect(controlesEnFila(290, 0)).toBe(true);
  });
});
