import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { estiloPorId } from "./catalogo";
import { razonContraste } from "./contraste";
import { EXITO } from "./fijos";
import type { TokenColor } from "./tipos";
import { evaluarContraste } from "./validar";
import { RADIOS_CSS } from "./variables";

/**
 * La app contra el núcleo de marca (`docs/design-system/tokens`). Día es su cara clara y Asfalto, la
 * oscura; los otros tres estilos no salen del núcleo. Si el núcleo cambia un valor, esto falla.
 */
type Grupo = Record<string, { $value?: string | { hex?: string; value?: number } }>;
const leer = (f: string) =>
  JSON.parse(readFileSync(join(process.cwd(), "docs/design-system/tokens", f), "utf8")) as Record<string, Grupo>;
const claro = leer("tokens.json");
const oscuro = leer("oscuro.json");

/** El hex de un rol, siguiendo las referencias como `{color.acento}`. */
function hex(tokens: Record<string, Grupo>, rol: string): string {
  const v = tokens.color![rol]?.$value;
  if (typeof v === "string") return hex(tokens, /^\{color\.([a-z-]+)\}$/.exec(v)![1]!);
  return v!.hex!.toLowerCase();
}

/** `suave`, `superficieAlta` y `marcaOscura` no tienen un rol propio en los dos temas del núcleo. */
const ROLES: Partial<Record<TokenColor, string>> = {
  fondo: "fondo",
  superficie: "superficie",
  borde: "linea",
  texto: "tinta",
  tenue: "texto-suave",
  marca: "acento",
  sobreMarca: "sobre-acento",
  alerta: "peligro",
  ambar: "aviso",
  info: "info",
};

/** Las únicas diferencias permitidas. El motivo se comprueba abajo: el valor del núcleo no llega a 4,5:1. */
const DIFERENCIAS = {
  dia: {
    marca: "ADR-126: con #9e5b0b no se lee sobre su tinte del 20 %, que el núcleo no contempla",
    ambar: "ADR-126: el aviso es el mismo ámbar que la marca",
    alerta: "ADR-126: con #b8362d no se lee sobre su tinte del 20 %",
    info: "ADR-126: con #5b5fc7 no se lee sobre su tinte del 20 %",
  },
  asfalto: {
    alerta: "ADR-126: con #f87171 no se lee sobre su tinte del 20 %",
    info: "ADR-126: con #60a5fa no se lee sobre su tinte del 20 %",
  },
} as const;

describe.each([
  ["dia", claro],
  ["asfalto", oscuro],
] as const)("%s contra el núcleo", (id, tokens) => {
  const estilo = estiloPorId(id)!;
  const permitidas = Object.keys(DIFERENCIAS[id]) as TokenColor[];

  it("todo color con rol en el núcleo es el suyo, salvo las diferencias anotadas", () => {
    const distintos = Object.entries(ROLES)
      .filter(([token, rol]) => estilo.colores[token as TokenColor] !== hex(tokens, rol))
      .map(([token]) => token);
    expect(distintos.sort()).toEqual([...permitidas].sort());
  });

  it("cada diferencia hace falta: con el color del núcleo ese par baja de 4,5:1", () => {
    for (const token of permitidas) {
      const colores = { ...estilo.colores, [token]: hex(tokens, ROLES[token]!) };
      const fallan = evaluarContraste(colores, "normal").filter((r) => !r.cumple && r.par.texto === token);
      expect(fallan.length, `${token} ya podría usar el valor del núcleo`).toBeGreaterThan(0);
    }
  });
});

it("el verde de «hecho» es el del núcleo en oscuro; en claro es más oscuro (ADR-125)", () => {
  expect(EXITO.oscuro.color).toBe(hex(oscuro, "exito"));
  expect(EXITO.claro.color).not.toBe(hex(claro, "exito"));
  const { superficieAlta } = estiloPorId("dia")!.colores;
  expect(razonContraste(hex(claro, "exito"), superficieAlta)).toBeLessThan(4.5);
  expect(razonContraste(EXITO.claro.color, superficieAlta)).toBeGreaterThanOrEqual(4.5);
});

it("los radios de «suave» son los del núcleo: 6 px en controles y 10 px en paneles", () => {
  const px = (t: string) => `${(claro.radio![t]!.$value as { value: number }).value / 16}rem`;
  expect(RADIOS_CSS.suave).toEqual({
    "--radius-lg": px("s"),
    "--radius-xl": px("s"),
    "--radius-2xl": px("m"),
    "--radius-tarjeta": px("l"),
  });
  // Sin nada guardado manda globals.css: tiene que decir lo mismo.
  const css = readFileSync(join(process.cwd(), "src/app/globals.css"), "utf8");
  for (const [nombre, valor] of Object.entries(RADIOS_CSS.suave)) expect(css).toContain(`${nombre}: ${valor};`);
  for (const id of ["dia", "asfalto"]) expect(estiloPorId(id)!.radio).toBe("suave");
});
