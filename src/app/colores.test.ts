import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CATEGORIAS } from "@/lib/categorias";

/** La paleta oscura del núcleo de marca en la app (ADR-129): contraste, categorías y nada suelto. */

const raiz = process.cwd();
const leer = (ruta: string) => readFileSync(join(raiz, ruta), "utf8");
const rutas = ["src", "public"]
  .flatMap((d) => readdirSync(join(raiz, d), { recursive: true, encoding: "utf8" }).map((r) => `${d}/${r.replaceAll("\\", "/")}`))
  .filter((r) => /\.(tsx?|css|svg)$/.test(r) && !/\.test\.tsx?$/.test(r));

const css = leer("src/app/globals.css");
const TOKENS = Object.fromEntries(
  [...css.matchAll(/--color-([a-z-]+):\s*(#[0-9a-f]{6});/g)].map((m) => [m[1]!, m[2]!]),
);
const token = (nombre: string): string => {
  const valor = TOKENS[nombre];
  if (!valor) throw new Error(`No existe --color-${nombre}`);
  return valor;
};

type Rgb = [number, number, number];
const rgb = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb;
const mezclar = (encima: Rgb, debajo: Rgb, alfa: number): Rgb =>
  encima.map((v, i) => v * alfa + debajo[i]! * (1 - alfa)) as Rgb;
const lineal = (c: Rgb): Rgb =>
  c.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)) as Rgb;
const luz = (c: Rgb) => {
  const [r, g, b] = lineal(c);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contraste = (a: Rgb, b: Rgb) => {
  const [x, y] = [luz(a), luz(b)].sort((m, n) => n - m) as [number, number];
  return (x + 0.05) / (y + 0.05);
};

const FONDOS = ["fondo", "superficie", "superficie-alta"] as const;

describe("paleta del núcleo de marca (ADR-129)", () => {
  it("los tokens son los del núcleo oscuro", () => {
    expect(TOKENS).toMatchObject({
      fondo: "#0f1729",
      superficie: "#16213a",
      "superficie-alta": "#1c2945",
      borde: "#2a3753",
      texto: "#e6eaf2",
      suave: "#c8d2e3",
      tenue: "#97a3bc",
      marca: "#f0a73a",
      "marca-oscura": "#3a2c14",
      exito: "#34d399",
      alerta: "#f87171",
      ambar: "#fbbf24",
      info: "#60a5fa",
    });
  });

  it("todo texto llega a 4.5:1 sobre los tres fondos", () => {
    for (const texto of ["texto", "suave", "tenue", "marca", "exito", "alerta", "ambar", "info"]) {
      for (const fondo of FONDOS) {
        expect(contraste(rgb(token(texto)), rgb(token(fondo))), `${texto} sobre ${fondo}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it("el texto de color también llega sobre su propio relleno translúcido, ya mezclado", () => {
    // El relleno más fuerte con texto encima que usa cada color.
    const rellenos: [string, number][] = [
      ["marca", 0.15],
      ["exito", 0.12],
      ["alerta", 0.1],
      ["ambar", 0.15],
      ["info", 0.12],
    ];
    for (const [color, alfa] of rellenos) {
      for (const fondo of FONDOS) {
        const relleno = mezclar(rgb(token(color)), rgb(token(fondo)), alfa);
        expect(contraste(rgb(token(color)), relleno), `${color} al ${alfa} sobre ${fondo}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it("los botones llenos se leen: fondo sobre marca, éxito y alerta, y ámbar sobre marca oscura", () => {
    for (const relleno of ["marca", "exito", "alerta"]) {
      expect(contraste(rgb(token("fondo")), rgb(token(relleno))), relleno).toBeGreaterThanOrEqual(4.5);
    }
    expect(contraste(rgb(token("marca")), rgb(token("marca-oscura")))).toBeGreaterThanOrEqual(4.5);
  });

  it("105, 116 y 106 siguen en rojo, con texto blanco legible y 3:1 contra lo que los rodea", () => {
    const rojo = rgb(token("alerta-solida"));
    expect(rojo[0]).toBeGreaterThan(2 * Math.max(rojo[1], rojo[2]));
    expect(contraste([255, 255, 255], rojo)).toBeGreaterThanOrEqual(4.5);
    for (const fondo of FONDOS) expect(contraste(rojo, rgb(token(fondo))), fondo).toBeGreaterThanOrEqual(3);
    expect(leer("src/components/emergencia/LlamarEmergencia.tsx")).toContain("bg-alerta-solida");
    expect(leer("src/app/global-error.tsx")).toContain(token("alerta-solida"));
  });

  it("el borde de lo que se toca llega a 3:1", () => {
    for (const fondo of FONDOS) {
      const debajo = rgb(token(fondo));
      expect(contraste(rgb(token("borde-control")), debajo), fondo).toBeGreaterThanOrEqual(3);
      for (const color of ["marca", "alerta", "ambar", "info"]) {
        expect(contraste(mezclar(rgb(token(color)), debajo, 0.7), debajo), `${color}/70`).toBeGreaterThanOrEqual(3);
      }
    }
    // Ningún control (clase `toque`) vuelve al borde que solo separa ni a uno de color más débil.
    const malos = rutas.flatMap((r) =>
      [...leer(r).matchAll(/"[^"\n]*"|`[^`]*`/g)]
        .map((m) => m[0])
        .filter((s) => /(?<![\w-])toque(?![\w-])/.test(s))
        .filter((s) => /(?<![\w:-])border-(borde(?![\w-])|(marca|alerta|ambar|info)\/[1-6]\d)/.test(s))
        .map((s) => `${r}: ${s}`),
    );
    expect(malos).toEqual([]);
  });

  it("las tres categorías se distinguen entre sí y del ámbar de marca", () => {
    // Distancia en OKLab: 0.02 es apenas perceptible; se pide cuatro veces eso.
    const oklab = (hex: string): Rgb => {
      const [r, g, b] = lineal(rgb(hex));
      const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
      const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
      const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
      return [
        0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
        1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
        0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
      ];
    };
    const colores = [...CATEGORIAS.map((c) => c.color), token("marca")];
    colores.forEach((a, i) =>
      colores.slice(i + 1).forEach((b) => {
        const [x, y] = [oklab(a), oklab(b)];
        expect(Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]), `${a} y ${b}`).toBeGreaterThanOrEqual(0.08);
      }),
    );
    for (const c of CATEGORIAS) {
      const color = rgb(c.color);
      expect(contraste(rgb(token("fondo")), color), `texto sobre ${c.id}`).toBeGreaterThanOrEqual(4.5);
      const relleno = mezclar(color, rgb(token("superficie")), 0x1f / 255);
      expect(contraste(color, relleno), `${c.id} sobre su relleno`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("no queda ningún color suelto: solo tokens, categorías y excepciones con motivo", () => {
    const permitidos = new Set<string>([
      ...Object.values(TOKENS),
      ...CATEGORIAS.map((c) => c.color),
      "#ffffff", // texto sobre rojo, QR y fondo de la foto
      "#1f1f1f", // texto del botón de Google (norma de Google)
      ...["#4285f4", "#34a853", "#fbbc05", "#ea4335"], // logotipo de Google
    ]);
    const sueltos = rutas
      .filter((r) => !r.endsWith(".svg")) // el logotipo tiene sus propios colores
      .flatMap((r) =>
        [...leer(r).matchAll(/#[0-9a-f]{6}\b|\brgba?\([^)]*\)/gi)]
          .map((m) => m[0].toLowerCase())
          .filter((c) => !permitidos.has(c) && !(r === "src/app/globals.css" && c === "rgb(221,221,221)"))
          .map((c) => `${r}: ${c}`),
      );
    expect(sueltos).toEqual([]);
  });

  it("el verde solo dice «hecho»: nunca en un botón ni en un enlace", () => {
    const conVerde = rutas.filter((r) => /(?<![\w-])(text|bg|border)-exito/.test(leer(r))).sort();
    expect(conVerde).toEqual([
      "src/components/arquitectura/PanelArquitectura.tsx",
      "src/components/circulo/PanelCirculo.tsx",
      "src/components/cuenta/FirmaDigital.tsx",
      "src/components/landing/VistaEventosPublica.tsx",
      "src/components/reportar/CabeceraResultado.tsx",
      "src/components/reportar/FlujoReporte.tsx",
      "src/components/reportes/TarjetaReporte.tsx",
      "src/components/sismos/AlarmaSismo.tsx",
      "src/components/sismos/ListaSismos.tsx",
      "src/components/ui/IndicadorRed.tsx",
      "src/components/ui/primitivos.tsx",
    ]);
    for (const r of conVerde) expect(leer(r), r).not.toMatch(/"[^"\n]*(?<![\w-])toque(?![\w-])[^"\n]*-exito/);
  });

  it("lo que se pinta antes de cargar la hoja de estilos usa el mismo fondo", () => {
    for (const r of ["src/app/layout.tsx", "src/app/manifest.ts", "src/app/global-error.tsx", "src/app/opengraph-image.tsx"]) {
      expect(leer(r), r).toContain(token("fondo"));
    }
  });
});
