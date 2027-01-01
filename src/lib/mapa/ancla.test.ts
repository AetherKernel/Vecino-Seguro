import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { anclaDeLista, cuantoBajar } from "./ancla";

const filas = [
  { id: "a", top: -200, bottom: -80 },
  { id: "b", top: -70, bottom: 50 },
  { id: "c", top: 60, bottom: 180 },
];

describe("girar el teléfono no pierde el sitio de la lista (V2-104)", () => {
  it("recuerda la primera fila que se ve, solo si se había bajado", () => {
    expect(anclaDeLista(filas, 500)).toEqual({ id: "b", top: -70 });
    expect(anclaDeLista(filas, 0)).toBeNull();
  });

  it("la deja donde estaba, o en el primer tercio si la pantalla quedó más baja", () => {
    expect(cuantoBajar(300, { id: "b", top: -70 }, 360)).toBe(370);
    expect(cuantoBajar(300, { id: "c", top: 500 }, 360)).toBe(180);
    expect(cuantoBajar(500, { id: "c", top: 500 }, 1500)).toBe(0);
  });

  it("el Mapa lo usa", () => {
    const mapa = readFileSync(new URL("../../components/mapa/MapaReportes.tsx", import.meta.url), "utf8");
    expect(mapa).toContain("useAnclaAlGirar(cajaLista, paginaPrevia, avisoDebajo && problemaUbicacion !== null)");
  });
});
