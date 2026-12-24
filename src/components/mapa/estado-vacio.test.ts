import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { EstadoVacio } from "./EstadoVacio";

const leer = (ruta: string) => readFileSync(new URL(ruta, import.meta.url), "utf8");

describe("la celda hexagonal de la marca en los estados vacíos", () => {
  it("es decorativa, toma el color del estilo y deja el porqué en texto", () => {
    const html = renderToStaticMarkup(
      createElement(EstadoVacio, { icono: "mapa" } as Parameters<typeof EstadoVacio>[0], "No hay avisos"),
    );
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain("No hay avisos");
    // Seis lados, y el color sale del estilo elegido.
    expect(html).toContain("M32 2 58 17V47L32 62 6 47V17Z");
    expect(html).toContain("stroke-tenue");
  });

  it("sale en las listas del mapa y en el 404, no en los errores", () => {
    expect(leer("./MapaReportes.tsx").match(/<EstadoVacio /g)).toHaveLength(2);
    expect(leer("../../app/not-found.tsx")).toContain("<CeldaVacia ");
    expect(leer("../../app/error.tsx")).not.toContain("CeldaVacia");
  });
});
