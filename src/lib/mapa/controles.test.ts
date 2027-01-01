import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { repartoDeControles, zoomEnFila } from "./controles";

describe("repartoDeControles (V2-022)", () => {
  it("el mapa de 400 px con la letra normal deja los controles en columna", () => {
    expect(repartoDeControles(400, 16)).toBe("columna");
    expect(repartoDeControles(640, 16)).toBe("columna");
  });

  it("un teléfono acostado (mapa de ~226 px) los pone en fila", () => {
    expect(repartoDeControles(226, 16)).toBe("fila");
  });

  it("con la letra al 200 % un mapa de 380 px ya no deja sitio a la columna", () => {
    expect(repartoDeControles(380, 32)).toBe("fila");
    expect(repartoDeControles(500, 32)).toBe("columna");
  });

  it("a 360×640 (mapa de 319 px) la fila única deja sitio a la columna; a 320×568, no (ADR-154)", () => {
    expect(repartoDeControles(319, 16, 360)).toBe("columna");
    expect(repartoDeControles(283, 16, 320)).toBe("fila");
  });

  it("si la fecha baja a una segunda fila, el zoom va a su lado y la brújula abajo (ADR-154)", () => {
    expect(repartoDeControles(320, 32, 320)).toBe("repartidos");
    expect(repartoDeControles(284, 24, 320)).toBe("repartidos");
    expect(repartoDeControles(500, 32, 448)).toBe("repartidos");
    expect(repartoDeControles(500, 32, 449)).toBe("columna");
  });

  it("si repartidos no caben, a lo alto o a lo ancho, van junto al botón de ubicación", () => {
    expect(repartoDeControles(300, 32, 320)).toBe("abajo");
    expect(repartoDeControles(500, 40, 320)).toBe("abajo");
    // 640×360 acostado con la letra al doble: la columna del mapa mide 282 px.
    expect(repartoDeControles(360, 32, 282)).toBe("abajo");
  });

  it("una raíz ilegible cae a 16 px", () => {
    expect(repartoDeControles(400, Number.NaN)).toBe("columna");
    expect(repartoDeControles(290, 0)).toBe("fila");
  });
});

describe("zoomEnFila: el + y el − del mapa ligero no llegan a los filtros", () => {
  it("en los tamaños comunes siguen apilados", () => {
    expect(zoomEnFila(319, 16, 68)).toBe(false);
    expect(zoomEnFila(284, 16, 68)).toBe(false);
  });

  it("el mapa ligero lo mide y la hoja de estilos lo aplica", () => {
    const leer = (ruta: string) => readFileSync(ruta, "utf8");
    expect(leer("src/components/mapa/MapaLeaflet.tsx")).toContain('contenedor.dataset.zoom = enFila ? "fila" : "columna"');
    const css = leer("src/app/globals.css");
    expect(css).toMatch(/\[data-zoom="fila"\] [^{]*\.leaflet-control-zoom \{\s*display: flex;/);
    // Los enlaces de los créditos, subrayados como en el otro mapa.
    expect(css).toMatch(/\.leaflet-control-attribution a \{[^}]*text-decoration: underline;/);
  });

  it("en un mapa de 215 px van lado a lado", () => {
    expect(zoomEnFila(215, 16, 60)).toBe(true);
  });

  it("el límite: apilados tocan justo el margen de los filtros", () => {
    expect(zoomEnFila(274, 16, 68)).toBe(false);
    expect(zoomEnFila(273, 16, 68)).toBe(true);
  });
});
