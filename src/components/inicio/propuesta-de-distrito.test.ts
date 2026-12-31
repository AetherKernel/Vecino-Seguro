import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { distritoPropuesto } from "@/lib/pedido-de-zona";
import { PropuestaDeDistrito } from "./PropuestaDeDistrito";

describe("el distrito se propone, no se impone (ADR-169)", () => {
  it("solo con una lectura de ahora y dentro de la cobertura", () => {
    expect(distritoPropuesto({ distrito: "Miraflores" }, null)).toBe("Miraflores");
    expect(distritoPropuesto({ distrito: "Miraflores" }, 1_000)).toBeNull();
    expect(distritoPropuesto({ distrito: null }, null)).toBeNull();
    expect(distritoPropuesto(null, null)).toBeNull();
  });

  it("pregunta, deja elegir otro y dice el margen si la ubicación es imprecisa", () => {
    const pinta = (margen: string | null) =>
      renderToStaticMarkup(
        createElement(PropuestaDeDistrito, {
          distrito: "Miraflores",
          margen,
          onConfirmar: () => {},
          onElegirOtro: () => {},
        }),
      );
    expect(pinta(null)).toContain("¿Vives en Miraflores?");
    expect(pinta(null)).toContain("Elegir otro distrito");
    expect(pinta(null)).not.toContain("aproximada");
    expect(pinta("puede fallar por unos 3 km")).toContain("puede fallar por unos 3 km");
  });

  it("la tarjeta no pide el permiso por su cuenta", () => {
    const fuente = readFileSync(new URL("./MiZona.tsx", import.meta.url), "utf8");
    expect(fuente.match(/solicitar\(\)/g)).toHaveLength(1);
  });
});

describe("al pedir otro distrito el foco no se pierde (V2-164)", () => {
  const zona = readFileSync("src/components/inicio/MiZona.tsx", "utf8").replace(/\r\n/g, "\n");

  it("pasa al título de la lista, como al confirmar", () => {
    expect(zona).toMatch(/onElegirOtro=\{\(\) => \{\s*enfocarTitulo\.current = true;\s*setCambiando\(true\);/);
    expect(zona).toContain("}, [distrito, cambiando]);");
    expect(zona).toMatch(/<h3 ref=\{titulo\} tabIndex=\{-1\}[^>]*>\s*¿En qué distrito vives\?/);
  });
});
