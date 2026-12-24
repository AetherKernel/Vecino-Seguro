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

  it("con la letra al 200 % el mismo mapa de 400 px ya no cabe en columna", () => {
    expect(controlesEnFila(400, 32)).toBe(true);
    expect(controlesEnFila(500, 32)).toBe(true);
    expect(controlesEnFila(520, 32)).toBe(false);
  });

  it("una raíz ilegible cae a 16 px", () => {
    expect(controlesEnFila(400, Number.NaN)).toBe(false);
    expect(controlesEnFila(300, 0)).toBe(true);
  });
});
