import { readFileSync } from "node:fs";
import type { Map as MapaDeLeaflet } from "leaflet";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { llegoAlDestino, puedeVolar, yaSeVe } from "@/lib/mapa/camara";

const leer = (ruta: string) => readFileSync(ruta, "utf8").replaceAll("\r\n", "\n");

/** Lo mínimo del navegador para que Leaflet cree un mapa de verdad, del tamaño que se pida. */
function caja(ancho: number, alto: number): HTMLElement {
  const nodo = (): Record<string, unknown> => ({
    style: {},
    className: "",
    clientWidth: ancho,
    clientHeight: alto,
    appendChild: (n: unknown) => n,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  });
  vi.stubGlobal("document", { documentElement: { style: {} }, createElement: nodo });
  return nodo() as unknown as HTMLElement;
}

describe("el mapa de respaldo detrás de la pantalla de los términos (V2-148)", () => {
  let crear: (ancho: number, alto: number) => MapaDeLeaflet;

  beforeAll(async () => {
    caja(0, 0);
    vi.stubGlobal("window", {
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      screen: {},
      getComputedStyle: () => ({ position: "relative" }),
      requestAnimationFrame: () => 1,
      cancelAnimationFrame: () => undefined,
      // Con esto Leaflet sabe que puede animar, como en un teléfono.
      WebKitCSSMatrix: class {
        m11 = 1;
      },
    });
    vi.stubGlobal("getComputedStyle", () => ({ position: "relative" }));
    vi.stubGlobal("navigator", { userAgent: "webkit", platform: "", appVersion: "" });
    const { default: L } = await import("leaflet");
    crear = (ancho, alto) =>
      L.map(caja(ancho, alto), { zoomControl: false, attributionControl: false }).setView([-12.05, -77.03], 12);
  });
  afterAll(() => vi.unstubAllGlobals());

  it("con el mapa de 0×0, Leaflet se cae si vuela; colocado sin animación, queda donde se pidió", () => {
    const mapa = crear(0, 0);
    expect(() => mapa.flyTo([-11.976, -76.994], 17, { duration: 0.6, animate: true })).toThrow("NaN");
    mapa.flyTo([-11.976, -76.994], 17, { duration: 0.6, animate: puedeVolar(mapa.getSize(), true) });
    expect(mapa.getZoom()).toBe(17);
    expect(mapa.getCenter().lat).toBeCloseTo(-11.976, 4);
    expect(mapa.getCenter().lng).toBeCloseTo(-76.994, 4);
  });

  it("a la vista sigue volando, salvo con menos movimiento", () => {
    const mapa = crear(360, 319);
    expect(puedeVolar(mapa.getSize(), true)).toBe(true);
    expect(puedeVolar(mapa.getSize(), false)).toBe(false);
    expect(() => mapa.flyTo([-11.976, -76.994], 17, { duration: 0.6, animate: true })).not.toThrow();
  });

  it("oculto, ningún aviso cuenta como ya visto", () => {
    const mapa = { width: 0, height: 0 };
    expect(yaSeVe({ punto: { x: 0, y: 0 }, mapa, margen: { arriba: 0, abajo: 0 }, zoom: 18 })).toBe(false);
  });

  it("si los avisos llegan después, el mapa se encuadra; si la persona ya lo movió, no (ADR-167)", () => {
    const mapa = crear(360, 319);
    const destino = { centro: [-12.0898, -76.9966] as [number, number], zoom: 9.5 };
    const llego = () =>
      llegoAlDestino(destino, {
        zoom: mapa.getZoom(),
        lejosPx: mapa.latLngToContainerPoint(destino.centro).distanceTo(mapa.getSize().divideBy(2)),
      });
    // Sin animación Leaflet redondea el nivel: sigue siendo a donde se lo mandó.
    mapa.flyTo(destino.centro, destino.zoom, { animate: false });
    expect(llego()).toBe(true);
    mapa.setZoom(mapa.getZoom() + 1, { animate: false });
    expect(llego()).toBe(false);
    mapa.setView([-12.2, -76.9], destino.zoom, { animate: false });
    expect(llego()).toBe(false);
    const f = leer("src/components/mapa/MapaLeaflet.tsx");
    expect(f).toMatch(/destino\.current = \{ centro: \[lat, lng\], zoom \};\s*map\.flyTo\(/);
    expect(f).toMatch(/dragend: \(\) => \{\s*destino\.current = null;/);
  });

  it("la pantalla usa las dos reglas, no recuerda un encuadre oculto y mide el mapa cuando aparece", () => {
    const respaldo = leer("src/components/mapa/MapaLeaflet.tsx");
    expect(respaldo.match(/\.flyTo\(/g)).toHaveLength(1);
    expect(respaldo).toContain("animate: puedeVolar(map.getSize(), animar)");
    expect(respaldo).toContain("if (map.getSize().x === 0) return;");
    const pantalla = leer("src/components/mapa/MapaReportes.tsx");
    expect(pantalla).toMatch(/if \(caja\.clientWidth === 0\) return;\s*alAparecer\.disconnect\(\);\s*setLibre\(medirLibre\(\)\);/);
  });
});
