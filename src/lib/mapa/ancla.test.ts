import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { anclaDeLista, cuantoBajar, seMiraElMapa } from "./ancla";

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

  it("quien bajó un poco y mira el mapa sigue en el mapa; al lado de la lista, el mapa no cuenta (V2-204)", () => {
    const dePie = { left: 0 };
    expect(seMiraElMapa({ top: 79, bottom: 501, right: 390 }, dePie, 844)).toBe(true);
    expect(seMiraElMapa({ top: -0.4, bottom: 421.6, right: 390 }, dePie, 844)).toBe(true);
    expect(seMiraElMapa({ top: -61, bottom: 361, right: 390 }, dePie, 844)).toBe(false);
    expect(seMiraElMapa({ top: 0, bottom: 390, right: 480 }, { left: 480 }, 390)).toBe(false);
    const gancho = readFileSync(new URL("../../components/mapa/useAnclaAlGirar.ts", import.meta.url), "utf8");
    expect(gancho).toMatch(/seMiraElMapa\(mapa, caja, window\.innerHeight\)\) return void \(ancla = null\);\s*ancla = anclaDeLista/);
  });

  it("el Mapa lo usa", () => {
    const mapa = readFileSync(new URL("../../components/mapa/MapaReportes.tsx", import.meta.url), "utf8");
    expect(mapa).toContain("useAnclaAlGirar(cajaLista, paginaPrevia, avisoDebajo && problemaUbicacion !== null)");
  });
});
