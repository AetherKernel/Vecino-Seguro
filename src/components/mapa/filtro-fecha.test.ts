import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { RANGOS_FECHA, rangosDeFecha, type IdRango } from "@/lib/mapa/filtros";
import { FiltroFecha } from "./FiltroFecha";

const leer = (ruta: string) => readFileSync(new URL(ruta, import.meta.url), "utf8");
const dibujar = (rango: IdRango, conServidor = false) =>
  renderToStaticMarkup(
    createElement(FiltroFecha, {
      rangos: rangosDeFecha(conServidor),
      rango,
      onCambio: () => undefined,
      onAbrir: () => undefined,
      fila: (boton) => boton,
    }),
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

  it("con el servidor lo más amplio se llama «30 días» y, como no esconde nada, va sin marca (ADR-167)", () => {
    expect(dibujar("todo", true)).toContain('aria-label="Desde cuándo: Últimos 30 días"');
    expect(dibujar("todo", true)).not.toMatch(/Siempre|chip-marca/);
  });

  it("dos toques: elegir cierra y devuelve el foco al botón", () => {
    const f = leer("./FiltroFecha.tsx");
    expect(f).toMatch(/onCambio\(r\);\s*cerrar\(\);/);
    expect(f).toContain("boton.current?.focus({ preventScroll: true });");
    // Un Escape cierra solo las opciones, no también la ficha.
    expect(f).toMatch(/e\.key !== "Escape" \|\| e\.defaultPrevented\) return;\s*e\.preventDefault\(\);/);
  });

  it("si no caben las cuatro, abre con la elegida al medio y se difumina el borde por donde sigue (V2-136)", () => {
    const f = leer("./FiltroFecha.tsx");
    expect(f).toContain("caja.scrollTop += medio(elegida) - medio(caja);");
    expect(f).toContain('{ izquierda: "arriba", derecha: "abajo", ambos: "ambos" }');
    // Con Tab, la enfocada también queda fuera del borde difuminado.
    expect(f).toContain("scroll-py-[30%]");
    const css = leer("../../app/globals.css");
    for (const lado of ["arriba", "abajo", "ambos"]) {
      expect(css).toMatch(new RegExp(`\\[data-mas-alto="${lado}"\\] \\{\\s*mask-image: [^;]*#000 min\\(30%, 44px\\)`));
    }
  });

  it("con letra muy grande, las opciones usan todo el alto que dejan los filtros", () => {
    expect(leer("./FiltroFecha.tsx")).toContain("@max-[14rem]:-mt-2 @max-[14rem]:max-h-[calc(100%+0.5rem)]");
  });

  it("abrir las opciones no cambia el alto de la fila, de donde sale la parte libre del mapa", () => {
    const f = leer("./FiltroFecha.tsx");
    expect(f.indexOf("{abierto ? (")).toBeGreaterThan(f.indexOf("</button>,"));
    expect(leer("./MapaReportes.tsx")).toMatch(/fila=\{\(fecha\) => \([\s\S]{0,250}ref=\{filtros\}/);
  });
});
