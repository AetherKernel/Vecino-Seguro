import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/** V2-172: lo que se toca para abrir o cerrar un formulario del Círculo desaparece; el foco tiene que ir a algún sitio. */
const f = readFileSync("src/components/circulo/VincularCirculo.tsx", "utf8").replace(/\r\n/g, "\n");

describe("el foco en los formularios del Círculo (V2-172)", () => {
  it("cada panel tiene un título que recibe el foco: código nuevo, leer y permiso", () => {
    const titulos = f.match(/<p tabIndex=\{-1\} data-titulo-panel[^>]*>\s*[\s\S]{0,140}?<\/p>/g) ?? [];
    expect(titulos).toHaveLength(3);
    expect(titulos.join()).toContain("¿A quién quieres cuidar?");
    expect(titulos.join()).toContain("Pídele un código a la persona que quieres que te vea");
    expect(titulos.join()).toContain("quiere ver tu ubicación");
  });

  it("al abrir, y al leer un código, va al título del panel", () => {
    expect(f.match(/focoPendiente\.current = "panel";\s*set(Vista|Pendiente)\(/g)).toHaveLength(3);
  });

  it("al salir el código, el foco va a su título (V2-182)", () => {
    expect(f).toMatch(/if \(enlace && titulo && \(activo === null \|\| activo\.contains\(titulo\)\)\) llevarA\(titulo, !seFue\.current\);\s*\}, \[enlace\]\);/);
    expect(f).toMatch(/<p ref=\{tituloCodigo\} tabIndex=\{-1\}[^>]*>\s*Muéstrale este código a/);
  });

  it("al cerrar el código abierto desde una ficha, el foco queda a la vista", () => {
    expect(f).toMatch(/alCerrarPara\(\);[^}]*if \(seccion\.current\) llevarA\(seccion\.current\);/);
  });

  it("al cerrar vuelve al botón que lo abrió", () => {
    expect(f).toContain('if (!para) focoPendiente.current = "ver";');
    expect(f.match(/focoPendiente\.current = "vean";\s*set(Vista|Pendiente)\(/g)).toHaveLength(2);
    expect(f).toContain("ref={botonVer}");
    expect(f).toContain("ref={botonVean}");
  });

  it("se mueve una vez, cuando ya se dibujó lo nuevo, y sin que lo pida nadie no se mueve", () => {
    expect(f).toMatch(/if \(!destino\) return;\s*focoPendiente\.current = null;[\s\S]{0,400}\}, \[vista, pendiente\]\);/);
  });
});
