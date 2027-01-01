import { readFileSync } from "node:fs";
import { cubicBezier, spring } from "motion";
import { describe, expect, it } from "vitest";
import { DURACION, RESORTE } from "@/lib/movimiento";
import { RUTAS_PESTANAS } from "@/lib/pestanas";

const barra = readFileSync("src/components/navegacion/BarraPestanas.tsx", "utf8");
const CSS = readFileSync("src/app/globals.css", "utf8");

describe("la pestaña elegida se desliza (ADR-143)", () => {
  it("las pestañas van en el orden que decide de qué lado entra cada pantalla", () => {
    expect([...barra.matchAll(/\{ href: "([^"]+)"/g)].map((m) => m[1])).toEqual([...RUTAS_PESTANAS]);
  });

  it("el fondo se corre al tocar, pero la pestaña actual es la de la pantalla que se ve", () => {
    expect(barra).toContain("visibles.findIndex((p) => p.href === (destino ?? ruta))");
    expect(barra).toContain('aria-current={ruta === pestana.href ? "page" : undefined}');
    // Solo adorna: ni se lee ni recibe toques.
    expect(barra).toMatch(/aria-hidden="true"\s+className=\{`pointer-events-none absolute/);
  });

  it("se mueve con transform y se apaga con movimiento reducido", () => {
    expect(barra).toContain('"motion-safe:transition-transform duration-(--dur-hoja) ease-(--curva-resorte)"');
    expect(barra).not.toMatch(/transition-all|motion\/react/);
  });

  it("su curva es el resorte de Motion", () => {
    const [a, b, c, d] = /--curva-resorte: cubic-bezier\(([^)]+)\);/.exec(CSS)![1]!.split(",").map(Number);
    const curva = cubicBezier(a!, b!, c!, d!);
    const resorte = spring({ keyframes: [0, 1], visualDuration: RESORTE.visualDuration, bounce: RESORTE.bounce });
    const total = DURACION.hoja * 1000;
    for (let t = 0; t <= 600; t += 10)
      expect(Math.abs(resorte.next(t).value - (t >= total ? 1 : curva(t / total))), `${t} ms`).toBeLessThan(0.02);
  });

  it("la barra no se rehace al pasar entre una pantalla libre y una con cuenta: si no, no podría deslizarse", () => {
    const puerta = readFileSync("src/components/acceso/PuertaAcceso.tsx", "utf8");
    // Lo de arriba (el error y el aviso) ocupa un solo lugar, y `children` va en el siguiente.
    expect(puerta).toMatch(/<ErrorDeAcceso value=\{errorConOlvido\}>\s*<>[\s\S]*?<\/>\s*\{children\}\s*<\/ErrorDeAcceso>/);
    expect(puerta).toContain("return <ErrorDeAcceso value={null}>{null}{children}</ErrorDeAcceso>;");
  });
});
