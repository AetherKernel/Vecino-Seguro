import { describe, expect, it } from "vitest";
import { cuantoCorrer } from "./tira";

const tira = { left: 12, right: 363 };

describe("la tira de filtros se corre hasta ver entero al elegido", () => {
  it("si ya se ve, no se mueve", () => {
    expect(cuantoCorrer({ left: 112, right: 250 }, tira)).toBe(0);
    expect(cuantoCorrer({ left: 36, right: 339 }, tira)).toBe(0);
  });

  it("cortado a la derecha o a la izquierda, se corre lo justo y asoma el de al lado", () => {
    expect(cuantoCorrer({ left: 262, right: 420 }, tira)).toBe(420 + 24 - 363);
    expect(cuantoCorrer({ left: -40, right: 60 }, tira)).toBe(-40 - 24 - 12);
  });

  it("si no cabe entero, se ve desde donde empieza", () => {
    const corre = cuantoCorrer({ left: 200, right: 700 }, tira);
    expect(200 - corre).toBe(12 + 24);
  });
});
