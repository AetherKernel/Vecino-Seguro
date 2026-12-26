import { readFileSync } from "node:fs";
import { spring } from "motion";
import { describe, expect, it } from "vitest";
import { DURACION, PASO_ESCALONADO, RESORTE_HOJA, TOPE_ESCALONADO } from "@/lib/movimiento";

const leer = (ruta: string) => readFileSync(ruta, "utf8");
const CSS = leer("src/app/globals.css");
const regla = (selector: string) => {
  const inicio = CSS.indexOf(`\n${selector} {`);
  expect(inicio, selector).toBeGreaterThan(-1);
  return CSS.slice(CSS.indexOf("{", inicio) + 1, CSS.indexOf("}", inicio));
};
const cascada = CSS.slice(CSS.indexOf("  .cascada >"), CSS.indexOf("/* Lo que se despliega"));

describe("hoja de detalle en el teléfono (ADR-143)", () => {
  it("el resorte del CSS es el de Motion, y sin `linear()` queda la curva de siempre", () => {
    const [duracion, ...curva] = String(spring(RESORTE_HOJA.visualDuration, RESORTE_HOJA.bounce)).split(" ");
    const conLinear = /@supports \(transition-timing-function: linear\(0, 1\)\) \{([\s\S]*?)\n\}/.exec(CSS)?.[1] ?? "";
    expect(conLinear).toContain(`--dur-resorte-hoja: ${duracion};`);
    expect(conLinear).toContain(`--resorte-hoja: ${curva.join(" ")};`);
    expect(CSS).toContain("--dur-resorte-hoja: var(--dur-hoja);\n  --resorte-hoja: var(--curva-hoja);");
  });

  it("si el resorte se pasa, debajo no se abre un hueco: la sombra es del color de la hoja", () => {
    expect(regla(".hoja-popup")).toMatch(/transition: transform var\(--dur-resorte-hoja\) var\(--resorte-hoja\);/);
    expect(regla(".hoja-popup")).toContain("box-shadow: 0 3rem 0 var(--color-superficie);");
  });

  it("baja sin rebote y, si se lanza con el dedo, a la velocidad del dedo; mientras arrastra no hay transición", () => {
    const orden = ["[data-ending-style]", "[data-swipe-dismiss]", "[data-swiping]"].map((a) =>
      CSS.indexOf(`:is(.hoja-popup, .hoja-fondo)${a} {`),
    );
    expect(orden.every((i) => i > 0)).toBe(true);
    // Pesan lo mismo: gana la última.
    expect([...orden].sort((a, b) => a - b)).toEqual(orden);
    expect(regla(":is(.hoja-popup, .hoja-fondo)[data-ending-style]")).toContain("transition-duration: var(--dur-media);");
    expect(regla(":is(.hoja-popup, .hoja-fondo)[data-swipe-dismiss]")).toContain("var(--drawer-swipe-strength, 1)");
    expect(regla(":is(.hoja-popup, .hoja-fondo)[data-swiping]")).toContain("transition-duration: 0s;");
  });

  it("el asa va fuera de `Drawer.Content`: ahí dentro el ratón no arrastra", () => {
    const f = leer("src/components/reportes/HojaDetalle.tsx");
    const asa = f.indexOf("cursor-grab");
    expect(asa).toBeGreaterThan(f.indexOf("<Drawer.Popup"));
    expect(asa).toBeLessThan(f.indexOf("<Drawer.Content>"));
  });
});

describe("detalle en el panel de escritorio (ADR-143)", () => {
  const f = leer("src/components/reportes/HojaDetalleBajoDemanda.tsx");
  const panel = leer("src/components/movimiento/PanelLateral.tsx");

  it("entra y sale por la derecha, sin ensanchar la página", () => {
    expect(f).toMatch(/<AnimatePresence>\s*\{reporte \? \(\s*<PanelLateral\s+key="detalle"/);
    expect(panel).toContain("initial={desde}");
    expect(panel).toMatch(/const desde = useEntrada\(FUERA\);/);
    expect(leer("src/components/mapa/MapaReportes.tsx")).toMatch(/data-pantalla-ancha=""\s+className="[^"]*\blg:overflow-x-clip\b/);
  });

  it("al cerrarlo el foco vuelve enseguida, aunque el panel siga saliendo", () => {
    expect(f).toContain("if (activo && activo !== document.body && !panel.current?.contains(activo)) return;");
  });
});

describe("cascada del contenido (ADR-143)", () => {
  it("el bloque con el 105, el 116 y el 106 no entra en ella", () => {
    expect(cascada).toContain(
      '.cascada > :not(.accion-inmediata, [href^="tel:"], :has(.accion-inmediata, [href^="tel:"])) {\n    animation: aparecer var(--dur-media) var(--curva) backwards;',
    );
    expect(leer("src/components/reportes/HojaDetalle.tsx")).toContain('className="cascada space-y-5');
  });

  it("los retrasos son los de Motion, y los últimos entran juntos", () => {
    const retrasos = [...cascada.matchAll(/:nth-child\((?:n \+ )?(\d+)\) \{\s*animation-delay: (\d+)ms;/g)].map((m) => [
      Number(m[1]),
      Number(m[2]),
    ]);
    expect(retrasos).toEqual(
      Array.from({ length: TOPE_ESCALONADO }, (_, i) => [i + 2, Math.round((i + 1) * PASO_ESCALONADO * 1000)]),
    );
    expect(cascada).toContain(`:nth-child(n + ${TOPE_ESCALONADO + 1})`);
    // Todo termina antes que la hoja, más un respiro.
    expect(TOPE_ESCALONADO * PASO_ESCALONADO + DURACION.media).toBeLessThan(0.5);
  });

  it("vive donde el movimiento está permitido", () => {
    const permitido = CSS.slice(CSS.indexOf("@media (prefers-reduced-motion: no-preference) {"));
    expect(permitido.slice(0, permitido.indexOf("\n}\n"))).toContain(".cascada >");
    expect(CSS.match(/\.cascada >/g)).toHaveLength(TOPE_ESCALONADO + 1);
  });
});
