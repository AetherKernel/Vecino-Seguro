import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { APAISADO } from "./useEscritorio";

const leer = (ruta: string) => readFileSync(new URL(ruta, import.meta.url), "utf8");

describe("Mapa con el teléfono echado (ADR-147: V2-095, V2-099, V2-104, V2-105)", () => {
  const css = leer("../../app/globals.css");
  const mapa = leer("./MapaReportes.tsx");
  const barra = leer("../navegacion/BarraPestanas.tsx");

  it("la variante y el detalle en el panel usan la misma consulta", () => {
    expect(css).toContain(`@custom-variant apaisado (@media ${APAISADO});`);
    expect(leer("./useEscritorio.ts")).toContain("`${ANCHO_ESCRITORIO}, ${APAISADO}`");
  });

  it("alcanza los tamaños de teléfono echado y deja fuera los de pie y el escritorio", () => {
    const limite = (nombre: string) => Number(new RegExp(`${nombre}: (\\d+)px`).exec(APAISADO)?.[1]);
    for (const [ancho, alto] of [[640, 360], [667, 375], [740, 360], [844, 390], [915, 412]] as const) {
      expect(ancho).toBeGreaterThanOrEqual(limite("min-width"));
      expect(ancho).toBeLessThanOrEqual(limite("max-width"));
      expect(alto).toBeLessThanOrEqual(limite("max-height"));
    }
    expect(APAISADO).toContain("(orientation: landscape)");
    expect(limite("max-width")).toBeLessThan(1024);
  });

  it("en el Mapa la barra va en columna a la izquierda, y la lista a la derecha del mapa", () => {
    expect(barra).toContain('const columna = ruta === "/mapa";');
    expect(barra).toContain("apaisado:right-auto");
    expect(mapa).toContain("apaisado:grid-cols-[minmax(0,1fr)_");
    expect(mapa).toContain("apaisado:sticky apaisado:top-0 apaisado:col-start-1");
  });

  it("con el mapa caído, lo que no entra de la tarjeta se alcanza deslizando", () => {
    expect(css).toMatch(/\.recuadro-mapa:has\(\[data-fallo-mapa\]\) \{\s*min-height: 0;\s*flex: 1;\s*overflow-y: auto;/);
  });
});
