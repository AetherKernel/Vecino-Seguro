import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync(new URL("./globals.css", import.meta.url), "utf8");

/** Si la regla del borde de Alto contraste acierta con un botón que lleva estas clases. */
function lleva(clases: string): boolean {
  const regla = /:root\[data-contraste="alto"\] \.toque([^{]+)\{/.exec(css)?.[1] ?? "";
  const excluido = /:not\(\[class\*="([^"]+)"\]\)/.exec(regla)?.[1];
  const selectores = [...regla.replace(/:not\([^)]*\)/, "").matchAll(/\[class([\^*~])="([^"]+)"\]/g)];
  const acierta = selectores.some(([, op, v = ""]) =>
    op === "^" ? clases.startsWith(v) : op === "~" ? clases.split(" ").includes(v) : clases.includes(v),
  );
  return acierta && !(excluido && clases.includes(excluido));
}

describe("Alto contraste: borde solo en lo que tiene fondo de superficie (V2-102)", () => {
  it("una pestaña sin elegir no lleva recuadro por su fondo al pasar el ratón", () => {
    expect(lleva("toque flex py-2.5 text-tenue lateral:hover:bg-superficie-alta")).toBe(false);
  });

  it("un botón con fondo de superficie sí lo lleva", () => {
    expect(lleva("toque rounded-full bg-superficie text-suave")).toBe(true);
    expect(lleva("bg-superficie-alta toque")).toBe(true);
  });
});
