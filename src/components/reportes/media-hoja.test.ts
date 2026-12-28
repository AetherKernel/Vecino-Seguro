import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CABE_MEDIA_HOJA } from "@/components/mapa/useEscritorio";
import { HOJA } from "@/lib/mapa/camara";

const leer = (ruta: string) => readFileSync(ruta, "utf8");
const hoja = leer("src/components/reportes/HojaDetalle.tsx");
const mapa = leer("src/components/mapa/MapaReportes.tsx");
const css = leer("src/app/globals.css");

describe("la ficha a media altura en el teléfono (mejora 2, ADR-151)", () => {
  it("se detiene a la mitad y entera, y la cámara cuenta con lo mismo", () => {
    expect(hoja).toContain("const PARADAS = [HOJA.media, 1];");
    expect(hoja).toContain(`max-h-[${HOJA.entera * 100}dvh]`);
    // Si midiera menos que la parada, Base UI dejaría una sola y oscurecería el mapa.
    const minimo = Number(/min-h-\[(\d+)dvh\]/.exec(hoja)?.[1]) / 100;
    expect(minimo).toBeGreaterThan(HOJA.media);
    expect(css).toContain(
      "transform: translateY(calc(var(--drawer-snap-point-offset, 0px) + var(--drawer-swipe-movement-y, 0px)));",
    );
  });

  it("sigue siendo modal: foco atrapado, Escape, «Atrás» y arrastrar para cerrar", () => {
    expect(hoja).not.toMatch(/modal=|disablePointerDismissal/);
    expect(hoja).toMatch(/if \(!abrir\) onCerrar\(\);/);
  });

  it("subirla no exige arrastrar: hay un botón, y el teclado la sube al llegar a lo que no se ve", () => {
    expect(hoja).toContain("Ver todo el aviso");
    expect(hoja).toMatch(/matches\(":focus-visible"\)/);
  });

  it("el 105, 116 y 106 se ven sin subirla, y la descripción larga no los empuja fuera", () => {
    const arriba = hoja.indexOf('<section aria-label="Si es urgente, llama">', hoja.indexOf("{reporte.descripcion}"));
    expect(arriba).toBeGreaterThan(hoja.indexOf("{reporte.descripcion}"));
    expect(arriba).toBeLessThan(hoja.indexOf('"Ver todo el aviso"'));
    expect(hoja).toContain('onVerTodo ? "line-clamp-1 [@media(min-height:38em)]:line-clamp-2 [@media(min-height:46.25em)]:line-clamp-4" : ""');
    // Con la letra grande no cabrían: se abre entera.
    expect(CABE_MEDIA_HOJA).toMatch(/\(min-height: 34\.5em\)/);
  });

  it("si con letra grande se abre entera, los números van antes de la descripción (V2-127)", () => {
    const primero = hoja.indexOf('className="hidden ficha-entera:block"');
    expect(primero).toBeGreaterThan(-1);
    expect(primero).toBeLessThan(hoja.indexOf("{reporte.descripcion}"));
    // Una sola vez a la vista: abajo queda solo la nota.
    expect(hoja).toContain('<div className="apretado:hidden ficha-entera:hidden">{urgencia}</div>');
    // Empieza justo donde deja de caber la media altura.
    expect(css).toContain("@custom-variant ficha-entera (@media (max-height: 34.49em)");
  });

  it("en una pantalla angosta para la letra también: el nombre y el lugar llegan a cinco renglones (V2-129)", () => {
    expect(CABE_MEDIA_HOJA).toMatch(/\(min-width: 17\.6em\)/);
    expect(css).toMatch(/@custom-variant ficha-entera .*@media \(max-width: 17\.59em\) and \(min-height: 480px\)/);
  });

  it("solo donde hay un mapa encima: en Cuenta y con el mapa caído se abre entera", () => {
    expect(mapa).toContain("const aMedias = cabeMedia && !escritorio && !falloBase;");
    expect(leer("src/components/cuenta/PanelCuenta.tsx")).not.toContain("aMedias");
  });

  it("al cerrarla la página vuelve a donde estaba, salvo con «Ver en el mapa»", () => {
    // Al empezar a bajar y al terminar: ahí Base UI suelta la página y puede haberla movido.
    expect(hoja.match(/ {2}volverA\(pagina\);/g)).toHaveLength(2);
    expect(hoja).toMatch(/haciaElMapa\.current = true;\s*if \(pagina\) pagina\.current = null;/);
  });

  it("al girar el teléfono con la hoja abierta la página no se va del mapa", () => {
    const ancla = leer("src/components/mapa/useAnclaAlGirar.ts");
    expect(ancla).toContain("if (pagina.current !== null) pagina.current = window.scrollY + top;");
    expect(ancla).toContain("window.innerWidth !== ancho || pagina.current !== null) return;");
  });
});
