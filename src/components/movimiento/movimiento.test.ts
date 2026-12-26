import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import * as m from "motion/react-m";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  CURVA,
  DURACION,
  PASO_ESCALONADO,
  RESORTE,
  RESORTE_HOJA,
  RESORTE_VISTO,
  retrasoEscalonado,
  TOPE_ESCALONADO,
  TRANSICION,
  TRANSICION_SALIDA,
} from "@/lib/movimiento";
import { Crece } from "./Crece";
import { ProveedorMovimiento, useEntrada, useMovimiento } from "./ProveedorMovimiento";

const CSS = readFileSync(join(process.cwd(), "src/app/globals.css"), "utf8");

function fuentes(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const ruta = join(dir, n);
    if (statSync(ruta).isDirectory()) return fuentes(ruta);
    return /\.tsx?$/.test(ruta) && !ruta.endsWith(".test.ts") ? [ruta] : [];
  });
}
/** Los archivos que usan Motion. */
const CON_MOTION = fuentes(join(process.cwd(), "src"))
  .map((ruta) => ({
    rel: ruta.slice(process.cwd().length + 1).replaceAll("\\", "/"),
    texto: readFileSync(ruta, "utf8"),
  }))
  .filter((f) => /from "motion(?:\/|")/.test(f.texto));

describe("duraciones y curvas (ADR-143)", () => {
  it("Motion y el CSS usan las mismas", () => {
    for (const [nombre, segundos] of Object.entries(DURACION))
      expect(CSS).toContain(`--dur-${nombre}: ${Math.round(segundos * 1000)}ms;`);
    expect(CSS).toContain(`--curva: cubic-bezier(${CURVA.app.join(", ")});`);
    expect(CSS).toContain(`--curva-hoja: cubic-bezier(${CURVA.hoja.join(", ")});`);
    expect(CSS).toContain(`--curva-salida: cubic-bezier(${CURVA.salida.join(", ")});`);
  });

  it("lo que se va es más corto que lo que llega, y nada pasa de 350 ms", () => {
    expect(TRANSICION_SALIDA.duration).toBeLessThan(TRANSICION.duration);
    for (const s of Object.values(DURACION)) expect(s).toBeLessThanOrEqual(0.35);
    for (const r of [RESORTE, RESORTE_HOJA, RESORTE_VISTO]) expect(r.visualDuration).toBeLessThanOrEqual(0.35);
  });

  it("el escalonado tiene tope: el último de una lista larga no espera más que el séptimo", () => {
    expect(retrasoEscalonado(0)).toBe(0);
    expect(retrasoEscalonado(1)).toBe(PASO_ESCALONADO);
    expect(retrasoEscalonado(200)).toBe(TOPE_ESCALONADO * PASO_ESCALONADO);
    expect(retrasoEscalonado(200)).toBeLessThan(0.25);
    expect(retrasoEscalonado(-1)).toBe(0);
  });
});

describe("sin Motion todo está a la vista", () => {
  function Entra() {
    const inicial = useEntrada({ opacity: 0, y: 12 });
    return createElement(m.p, { initial: inicial, animate: { opacity: 1, y: 0 } }, "hola");
  }

  it("lo que entra sale del servidor en su sitio y opaco", () => {
    const html = renderToStaticMarkup(createElement(ProveedorMovimiento, null, createElement(Entra)));
    expect(html).toBe('<p style="opacity:1;transform:none">hola</p>');
  });

  it("el visto de «hecho» sale ya de su tamaño", () => {
    expect(renderToStaticMarkup(createElement(Crece, null, "hecho"))).toBe('<span style="transform:none">hecho</span>');
  });

  it("en el servidor, y al hidratar, se responde que todavía no se puede mover nada", () => {
    let listo: boolean | null = null;
    function Mira() {
      listo = useMovimiento();
      return null;
    }
    renderToStaticMarkup(createElement(ProveedorMovimiento, null, createElement(Mira)));
    expect(listo).toBe(false);
  });
});

describe("cómo se usa Motion", () => {
  const proveedor = CON_MOTION.find((f) => f.rel.endsWith("ProveedorMovimiento.tsx"))?.texto ?? "";

  it("respeta a quien pidió menos movimiento: ni siquiera se descarga", () => {
    expect(proveedor).toContain('<MotionConfig reducedMotion="user"');
    expect(proveedor).toMatch(/await conPermiso\(\);\s*await enCalma\(\);\s*const \{ default: rasgos \} = await import\("\.\/rasgos"\);/);
  });

  it("lo pesado va aparte: nadie más lo importa, y `strict` avisa si alguien usa el componente completo", () => {
    expect(proveedor).toMatch(/<LazyMotion features=\{cargar\} strict>/);
    const pesados = CON_MOTION.filter((f) => /\bdom(?:Animation|Layout|Max|Drag)\b/.test(f.texto)).map((f) => f.rel);
    expect(pesados).toEqual(["src/components/movimiento/rasgos.ts"]);
    const completos = CON_MOTION.filter((f) => /import\s*\{[^}]*\bmotion\b[^}]*\}\s*from "motion/.test(f.texto));
    expect(completos.map((f) => f.rel)).toEqual([]);
  });

  it("de dónde parte algo lo decide `useEntrada`: un `initial` a mano saldría invisible del servidor", () => {
    const malos = CON_MOTION.flatMap((f) =>
      [...f.texto.matchAll(/\binitial=(\{\{|"[^"]*")/g)].map((x) => `${f.rel}: ${x[0]}`),
    );
    expect(malos).toEqual([]);
  });

  it("nada se repite sin fin ni mueve el tamaño: solo transform y opacidad", () => {
    const malos = CON_MOTION.flatMap((f) => [
      ...(/repeat(?:Type|Delay)?:/.test(f.texto) ? [`${f.rel}: repeat`] : []),
      ...[...f.texto.matchAll(/\b(?:animate|exit|initial|useEntrada)[=(]\{?\{([^}]*)\}/g)].flatMap((x) =>
        [...x[1]!.matchAll(/(\w+):/g)]
          .map((c) => c[1]!)
          .filter((c) => !["opacity", "x", "y", "scale", "rotate", "transition", "duration", "delay", "ease"].includes(c))
          .map((c) => `${f.rel}: ${c}`),
      ),
    ]);
    expect(malos).toEqual([]);
  });
});
