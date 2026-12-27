import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BuscarDistrito } from "./BuscarDistrito";

const caja = (elegido: string | null) =>
  renderToStaticMarkup(createElement(BuscarDistrito, { elegido, onElegir: () => {}, onBorrar: () => {} }));

const mapa = readFileSync(new URL("./MapaReportes.tsx", import.meta.url), "utf8");
const entre = (desde: string, hasta: string) => {
  const i = mapa.indexOf(desde);
  const j = mapa.indexOf(hasta, i);
  expect(i, desde).toBeGreaterThan(-1);
  expect(j, hasta).toBeGreaterThan(i);
  return mapa.slice(i, j);
};

describe("buscador de distritos: no dice un distrito que ya no se mira (V2-110)", () => {
  it("muestra el distrito que le dan, y nada cuando se lo quitan", () => {
    expect(caja("Comas")).toMatch(/<input[^>]*value="Comas"/);
    expect(caja(null)).not.toContain('value="Comas"');
    expect(caja(null)).toMatch(/<input[^>]*value=""/);
  });

  it("el Mapa lo vacía al ir a «Mi ubicación» y lo llena al elegir un distrito", () => {
    expect(entre("const irAMi = useCallback", "const ubicarme")).toContain("setBuscado(null);");
    expect(entre("const irADistrito = useCallback", "return (")).toContain("setBuscado(distrito);");
    expect(mapa).toContain("<Buscador elegido={buscado} onElegir={irADistrito} onBorrar={olvidarBuscado} />");
  });
});
