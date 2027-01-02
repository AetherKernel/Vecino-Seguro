import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/** VS-93: los paneles del Círculo entran como los pasos de Reportar; `.paso-entra` se apaga con menos movimiento. */
const f = readFileSync("src/components/circulo/VincularCirculo.tsx", "utf8").replace(/\r\n/g, "\n");

describe("la entrada de los paneles del Círculo (VS-93)", () => {
  it("los tres paneles entran por la derecha, en una caja que no se vuelve a montar con ellos", () => {
    // El del permiso también: era el único que aparecía de golpe (V2-201).
    expect(f).toMatch(/<div className="paso-entra">\s*<Consentimiento\s/);
    expect(f).toMatch(/<div className="paso-entra">\s*<MostrarCodigo\s/);
    expect(f).toMatch(/<div className="paso-entra">\s*<LeerCodigo\s/);
  });

  it("los dos botones entran por la izquierda solo al volver de un panel", () => {
    expect(f).toContain('className={`scroll-mt-4 ${huboPanel ? "paso-entra paso-atras" : ""}`}');
    expect(f).toContain('const hayPanel = vista !== "cerrado" || pendiente !== null || para !== null;');
    expect(f).toMatch(/if \(hayPanel\) setHuboPanel\(true\);/);
  });

  it("la animación vive solo donde se permite el movimiento y nada la espera", () => {
    const css = readFileSync("src/app/globals.css", "utf8").replace(/\r\n/g, "\n");
    const permitido = css.slice(css.lastIndexOf("@media (prefers-reduced-motion: no-preference)", css.indexOf("  .paso-entra {")));
    expect(permitido.indexOf("  .paso-entra {")).toBeGreaterThan(0);
    expect(f).not.toMatch(/AnimatePresence|onAnimationEnd/);
  });
});
