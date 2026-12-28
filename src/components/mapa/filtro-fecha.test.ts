import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { RANGOS_FECHA, type IdRango } from "@/lib/mapa/filtros";
import { FiltroFecha } from "./FiltroFecha";

const leer = (ruta: string) => readFileSync(new URL(ruta, import.meta.url), "utf8");
const dibujar = (rango: IdRango) =>
  renderToStaticMarkup(
    createElement(FiltroFecha, { rango, onCambio: () => undefined, onAbrir: () => undefined, fila: (boton) => boton }),
  );

describe("los filtros del Mapa en una fila, con la fecha en un botón (ADR-154)", () => {
  it("el botón dice la fecha elegida, con su nombre completo para el lector, y nace cerrado", () => {
    for (const { id, etiqueta, nombre } of RANGOS_FECHA) {
      const html = dibujar(id);
      expect(html).toContain(`>${etiqueta}<`);
      expect(html).toContain(`aria-label="Desde cuándo: ${nombre ?? etiqueta}"`);
      expect(html).toContain('aria-expanded="false"');
      expect(html.match(/<button/g)).toHaveLength(1);
    }
  });

  it("con una fecha elegida lleva la marca, porque hay avisos que no se ven; con «Siempre», no", () => {
    expect(dibujar("7d")).toContain("chip-marca");
    expect(dibujar("todo")).not.toContain("chip-marca");
  });

  it("dos toques: elegir cierra y devuelve el foco al botón", () => {
    const f = leer("./FiltroFecha.tsx");
    expect(f).toMatch(/onCambio\(r\);\s*cerrar\(\);/);
    expect(f).toContain("boton.current?.focus({ preventScroll: true });");
    // Un Escape cierra solo las opciones, no también la ficha.
    expect(f).toMatch(/e\.key !== "Escape" \|\| e\.defaultPrevented\) return;\s*e\.preventDefault\(\);/);
  });

  it("abrir las opciones no cambia el alto de la fila, de donde sale la parte libre del mapa", () => {
    const f = leer("./FiltroFecha.tsx");
    expect(f.indexOf("{abierto ? (")).toBeGreaterThan(f.indexOf("</button>,"));
    expect(leer("./MapaReportes.tsx")).toMatch(/fila=\{\(fecha\) => \([\s\S]{0,250}ref=\{filtros\}/);
  });
});
