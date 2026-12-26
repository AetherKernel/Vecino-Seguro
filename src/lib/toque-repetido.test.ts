import { describe, expect, it } from "vitest";
import { esElMismoToque } from "./toque-repetido";

const primero = { t: 1000, x: 200, y: 400 };

describe("toque repetido (V2-094)", () => {
  it("reconoce el segundo toque de un toque doble, con el dedo un poco corrido", () => {
    for (const ms of [100, 200, 300, 400]) {
      expect(esElMismoToque(primero, { t: 1000 + ms, x: 210, y: 412 }), `${ms} ms`).toBe(true);
    }
  });

  it("deja pasar lo que se toca en otro sitio, aunque sea enseguida: el 105 no espera", () => {
    expect(esElMismoToque(primero, { t: 1100, x: 200, y: 425 })).toBe(false);
  });

  it("deja pasar un toque nuevo en el mismo sitio", () => {
    expect(esElMismoToque(primero, { t: 1501, x: 200, y: 400 })).toBe(false);
  });
});
