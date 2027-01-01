import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { repartoDeControles, repartoDelZoom } from "./controles";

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

  it("si junto al botón de ubicación chocarían con la fecha, van encima casi sin hueco", () => {
    expect(repartoDeControles(240, 32, 320)).toBe("pegado");
    // A 360 px caben al lado de la fecha; con 215 px de alto tampoco caben encima.
    expect(repartoDeControles(240, 32, 360)).toBe("abajo");
    expect(repartoDeControles(215, 32, 320)).toBe("abajo");
  });

  it("una raíz ilegible cae a 16 px", () => {
    expect(repartoDeControles(400, Number.NaN)).toBe("columna");
    expect(repartoDeControles(290, 0)).toBe("fila");
  });
});

describe("repartoDelZoom: el + y el − del mapa ligero no llegan a los filtros", () => {
  const con = (ancho: number, alto: number, rem: number, filtros: number) => repartoDelZoom({ ancho, alto }, rem, filtros);

  it("en los tamaños comunes siguen apilados", () => {
    expect(con(360, 319, 16, 68)).toBe("columna");
    expect(con(320, 284, 16, 68)).toBe("columna");
  });

  it("en un mapa de 215 px van lado a lado", () => {
    expect(con(360, 215, 16, 60)).toBe("fila");
  });

  it("el límite: apilados tocan justo el margen de los filtros", () => {
    expect(con(360, 274, 16, 68)).toBe("columna");
    expect(con(360, 273, 16, 68)).toBe("fila");
  });

  it("con la letra al 200 % y un mapa muy bajo van junto al botón de ubicación, al lado de la fecha (V2-176)", () => {
    expect(con(360, 320, 32, 164)).toBe("fila");
    expect(con(360, 240, 32, 164)).toBe("junto");
    expect(con(360, 215, 32, 164)).toBe("junto");
    // Desde 14 rem de ancho la fecha va en el primer renglón.
    expect(con(448, 240, 32, 82)).toBe("fila");
  });

  it("a 320 px de ancho chocarían con la fecha: se quedan encima, sin hueco", () => {
    expect(con(320, 240, 32, 164)).toBe("pegado");
    expect(con(320, 320, 32, 164)).toBe("fila");
  });

  it("el mapa ligero lo mide y la hoja de estilos lo aplica", () => {
    const leer = (ruta: string) => readFileSync(ruta, "utf8");
    expect(leer("src/components/mapa/MapaLeaflet.tsx")).toContain("contenedor.dataset.zoom = repartoDelZoom(medida, rem,");
    const css = leer("src/app/globals.css");
    for (const modo of ["fila", "junto", "pegado"]) expect(css).toContain(`[data-zoom="${modo}"]`);
    // La raya va entre los dos botones.
    expect(css.match(/--raya-zoom: 0 1px 0 0;\s*display: flex;/g)).toHaveLength(2);
    expect(css).toContain("border-width: var(--raya-zoom, 0 0 1px);");
    // Los enlaces de los créditos, subrayados como en el otro mapa.
    expect(css).toMatch(/\.leaflet-control-attribution a \{[^}]*text-decoration: underline;/);
  });
});
