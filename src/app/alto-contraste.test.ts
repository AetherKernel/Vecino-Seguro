import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync(new URL("./globals.css", import.meta.url), "utf8");

/** Si unas clases cumplen todos los `[class…="…"]` de un tramo de selector, con `alguno` basta uno. */
function cumple(clases: string, tramo: string, alguno = false): boolean {
  const pruebas = [...tramo.matchAll(/\[class([\^*])="([^"]+)"\]/g)].map(([, op, v = ""]) =>
    op === "^" ? clases.startsWith(v) : clases.includes(v),
  );
  return alguno ? pruebas.some(Boolean) : pruebas.every(Boolean);
}

/** El borde que deja Alto contraste a un `.toque` con estas clases: la última regla que acierta manda. */
function borde(clases: string): string {
  let resultado = "ninguno";
  for (const [, selector = "", valor = ""] of css.matchAll(
    /:root\[data-contraste="alto"\] \.toque([^{]+)\{\s*border: ([^;]+);/g,
  )) {
    const [si = "", no = ""] = selector.split(":not(");
    if (cumple(clases, si) && !cumple(clases, no, true)) resultado = valor === "0" ? "ninguno" : "recuadro";
  }
  return resultado;
}

describe("Alto contraste: recuadro solo en lo que tiene fondo de superficie (V2-102)", () => {
  it("una pestaña sin elegir no lo lleva por su fondo al pasar el ratón", () => {
    expect(borde("toque flex py-2.5 text-tenue lateral:hover:bg-superficie-alta")).toBe("ninguno");
  });

  it("un botón con fondo de superficie sí lo lleva", () => {
    expect(borde("toque rounded-full bg-superficie text-suave")).toBe("recuadro");
    expect(borde("bg-superficie-alta toque hover:bg-superficie")).toBe("recuadro");
  });
});
