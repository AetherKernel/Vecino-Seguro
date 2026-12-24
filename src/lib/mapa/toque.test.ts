import { describe, expect, it } from "vitest";
import { masCercano } from "./toque";

describe("masCercano", () => {
  it("entre dos avisos dentro del margen elige el más próximo al dedo", () => {
    const a = { id: "a", x: 0, y: 0 };
    const b = { id: "b", x: 20, y: 0 };
    expect(masCercano({ x: 12, y: 0 }, [a, b], (p) => p)).toBe(b);
    expect(masCercano({ x: 8, y: 0 }, [b, a], (p) => p)).toBe(a);
  });

  it("sin nada cerca no devuelve nada", () => {
    expect(masCercano({ x: 0, y: 0 }, [], () => ({ x: 0, y: 0 }))).toBeUndefined();
  });
});
