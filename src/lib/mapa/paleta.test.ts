import { describe, expect, it } from "vitest";
import { ESTILOS_INCLUIDOS } from "@/lib/estilos/catalogo";
import { razonContraste } from "@/lib/estilos/contraste";
import { evaluarPaletaMapa, fallosDePaletaMapa, paletaMapa } from "./paleta";
import {
  afinarAncho,
  ZOOM_DISTRITOS_DEL_MAPA,
  quitarFuentesRaster,
  recolorearCapa,
  recolorearEstiloMapa,
  type Json,
} from "./recolorear";

describe("paleta del mapa", () => {
  for (const e of ESTILOS_INCLUIDOS) {
    it(`${e.id}: los nombres se leen (${e.contraste === "alto" ? "7:1" : "4.5:1"}), las calles principales se ven (3:1) y los avisos destacan`, () => {
      expect(fallosDePaletaMapa(e).map((f) => `${f.id} ${f.razon.toFixed(2)}`)).toEqual([]);
      const p = paletaMapa(e);
      const minimo = e.contraste === "alto" ? 7 : 4.5;
      for (const suelo of [p.fondo, p.agua, p.parque]) {
        expect(razonContraste(p.texto, suelo)).toBeGreaterThanOrEqual(minimo);
      }
      for (const suelo of [p.fondo, p.agua, p.parque]) {
        expect(razonContraste(p.calleMayor, suelo)).toBeGreaterThanOrEqual(
          e.contraste === "alto" ? 4.5 : 3,
        );
      }
    });
  }

  it("sin una paleta que lea, el estilo se marca como no válido para el mapa (lo usa el editor)", () => {
    const base = ESTILOS_INCLUIDOS[0]!;
    // Texto casi igual al fondo: ningún nombre se leería.
    const ilegible = {
      ...base,
      colores: { ...base.colores, texto: base.colores.fondo },
    };
    const fallos = fallosDePaletaMapa(ilegible);
    expect(fallos.length).toBeGreaterThan(0);
    expect(fallos.some((f) => f.id.startsWith("nombres-"))).toBe(true);
    expect(fallos[0]!.descripcion).toMatch(/^Los nombres/);
  });

  it("evaluarPaletaMapa cubre nombres, calles y avisos sobre suelo, agua y parques", () => {
    const ids = evaluarPaletaMapa(ESTILOS_INCLUIDOS[0]!).map((r) => r.id);
    for (const esperado of [
      "nombres-fondo",
      "nombres-agua",
      "nombres-parque",
      "calle-mayor-fondo",
      "calle-mayor-agua",
      "calle-menor",
      "aviso-actividad_sospechosa-agua",
    ]) {
      expect(ids, esperado).toContain(esperado);
    }
  });
});

const p = paletaMapa(ESTILOS_INCLUIDOS.find((e) => e.id === "alto-contraste")!);

describe("recolorear el estilo del mapa", () => {
  const estilo = (): Json => ({
    version: 8,
    sprite: "https://tiles.openfreemap.org/sprites/ofm_f384/ofm",
    glyphs: "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf",
    sources: {
      ne2_shaded: { type: "raster", url: "https://tiles.openfreemap.org/natural_earth" },
      openmaptiles: { type: "vector", url: "https://tiles.openfreemap.org/planet" },
    },
    layers: [
      { id: "background", type: "background", paint: { "background-color": "rgb(12,12,12)" } },
      { id: "natural_earth", type: "raster", source: "ne2_shaded" },
      {
        id: "water",
        type: "fill",
        source: "openmaptiles",
        "source-layer": "water",
        paint: { "fill-color": "rgb(27,27,29)", "fill-opacity": 0.4 },
      },
      {
        id: "highway_major_inner",
        type: "line",
        source: "openmaptiles",
        "source-layer": "transportation",
        paint: { "line-color": "hsl(0,0%,7%)", "line-opacity": 0.3 },
      },
      {
        id: "highway_minor",
        type: "line",
        source: "openmaptiles",
        "source-layer": "transportation",
        paint: { "line-color": "#181818" },
      },
      {
        id: "poi_r20",
        type: "symbol",
        source: "openmaptiles",
        "source-layer": "poi",
        layout: { "icon-image": "x", "text-field": "{name}" },
      },
      {
        id: "place_suburb",
        type: "symbol",
        source: "openmaptiles",
        "source-layer": "place",
        layout: { "text-field": "{name}", "text-font": ["Noto Sans Regular"], "icon-image": "dot" },
        paint: { "text-color": "rgb(101,101,101)", "text-halo-color": "rgba(0,0,0,0.7)" },
      },
      {
        // Una capa nueva que el esquema no conocía: igual se pinta su texto.
        id: "capa_nueva_2030",
        type: "symbol",
        source: "openmaptiles",
        "source-layer": "nueva_capa",
        layout: { "text-field": "{name}", "text-font": ["Noto Sans Bold"] },
        paint: { "text-color": "#303030" },
      },
      {
        id: "capa_rara",
        type: "fill",
        source: "openmaptiles",
        "source-layer": "otra_cosa",
        paint: { "fill-color": "#123456" },
      },
    ],
  });
  const capa = (e: Json, id: string): Json => (e.layers as Json[]).find((c) => c.id === id) as Json;

  it("pinta suelo, agua y calles con la paleta y quita lo que depende de imágenes del estilo", () => {
    const r = recolorearEstiloMapa(estilo(), p);
    expect((capa(r, "background").paint as Json)["background-color"]).toBe(p.fondo);
    expect((capa(r, "water").paint as Json)["fill-color"]).toBe(p.agua);
    expect((capa(r, "water").paint as Json)["fill-opacity"]).toBe(1);
    expect((capa(r, "highway_major_inner").paint as Json)["line-color"]).toBe(p.calleMayor);
    expect((capa(r, "highway_minor").paint as Json)["line-color"]).toBe(p.calleMenor);
    expect(capa(r, "natural_earth")).toBeUndefined();
    expect(Object.keys(r.sources as Json)).toEqual(["openmaptiles"]);
    expect(r.sprite).toBeUndefined();
  });

  it("todo nombre se pinta con el texto y el halo de la paleta, también en capas desconocidas", () => {
    const r = recolorearEstiloMapa(estilo(), p);
    for (const id of ["place_suburb", "capa_nueva_2030"]) {
      const paint = capa(r, id).paint as Json;
      expect(paint["text-color"], id).toBe(p.texto);
      expect(paint["text-halo-color"], id).toBe(p.halo);
      expect(paint["text-halo-width"], id).toBeGreaterThanOrEqual(1.5);
      expect((capa(r, id).layout as Json)["icon-image"], id).toBeUndefined();
    }
    // Los comercios (iconos del sprite) no se dibujan.
    expect((capa(r, "poi_r20").layout as Json).visibility).toBe("none");
  });

  it("las calles chicas solo aparecen al acercarse; las principales, siempre", () => {
    const r = recolorearEstiloMapa(estilo(), p);
    expect(capa(r, "highway_minor").minzoom).toBe(14);
    expect(capa(r, "highway_major_inner").minzoom).toBeUndefined();
  });

  it("una capa que no reconoce se deja como viene y no rompe nada", () => {
    const r = recolorearEstiloMapa(estilo(), p);
    expect((capa(r, "capa_rara").paint as Json)["fill-color"]).toBe("#123456");
  });

  it("no modifica el estilo original ni falla con formatos raros", () => {
    const original = estilo();
    const copia = JSON.stringify(original);
    recolorearEstiloMapa(original, p);
    expect(JSON.stringify(original)).toBe(copia);
    expect(recolorearEstiloMapa({ version: 8 }, p)).toEqual({ version: 8 });
    expect(() => recolorearCapa({ id: 3, type: null } as unknown as Json, p)).not.toThrow();
    const raro = { ...estilo(), layers: [null, 5, "x", ...(estilo().layers as unknown[])] };
    expect(() => recolorearEstiloMapa(raro, p)).not.toThrow();
  });

  it("quitarFuentesRaster elimina las fuentes de imagen y las capas que las usan", () => {
    const r = quitarFuentesRaster(estilo());
    expect(Object.keys(r.sources as Json)).toEqual(["openmaptiles"]);
    expect((r.layers as Json[]).some((c) => c.type === "raster")).toBe(false);
  });
});

describe("rótulos del mapa en español, distritos y trazo (ADR-119)", () => {
  const capa = (nombre: string, extra: Json): Json => ({
    id: nombre,
    type: "symbol",
    source: "openmaptiles",
    "source-layer": "place",
    layout: {
      "text-field": ["coalesce", ["get", "name_en"], ["get", "name"]],
      "text-font": ["Noto Sans"],
    },
    paint: {},
    ...extra,
  });
  const p = paletaMapa(ESTILOS_INCLUIDOS[0]!);

  it("ningún rótulo usa name_en: se lee name:es y, si falta, el nombre local", () => {
    const r = recolorearCapa(
      capa("label_other", {
        layout: {
          "text-field": [
            "case",
            ["has", "name:nonlatin"],
            ["concat", ["get", "name:latin"], "\n", ["get", "name:nonlatin"]],
            ["coalesce", ["get", "name_en"], ["get", "name"]],
          ],
          "text-font": ["Noto Sans"],
        },
      }),
      p,
    );
    const campo = JSON.stringify((r.layout as Json)["text-field"]);
    expect(campo).not.toContain("name_en");
    expect(campo).toBe('["coalesce",["get","name:es"],["get","name"]]');
  });

  it("los números de carretera (PE-1N) no se dibujan", () => {
    const r = recolorearCapa(
      capa("highway-shield-non-us", {
        "source-layer": "transportation_name",
        layout: { "text-field": ["to-string", ["get", "ref"]], "text-font": ["Noto Sans"] },
      }),
      p,
    );
    expect((r.layout as Json).visibility).toBe("none");
  });

  it("los distritos del mapa base son más grandes y entran donde termina la capa local", () => {
    const r = recolorearCapa(capa("label_other", { minzoom: 8 }), p);
    expect(r.minzoom).toBe(ZOOM_DISTRITOS_DEL_MAPA);
    const tamano = (r.layout as Json)["text-size"] as unknown[];
    expect(tamano[tamano.length - 1]).toBeGreaterThanOrEqual(13);
  });

  it("el trazo de las calles se afina sin romper la expresión de zoom", () => {
    expect(afinarAncho(10, 0.5)).toBe(5);
    expect(afinarAncho(["interpolate", ["exponential", 1.2], ["zoom"], 8, 2, 20, 20], 0.5)).toEqual(
      ["interpolate", ["exponential", 1.2], ["zoom"], 8, 1, 20, 10],
    );
    expect(afinarAncho(["get", "x"], 0.5)).toEqual(["get", "x"]);
    const r = recolorearCapa(
      {
        id: "highway_major_inner",
        type: "line",
        source: "openmaptiles",
        "source-layer": "transportation",
        paint: { "line-width": ["interpolate", ["linear"], ["zoom"], 8, 2, 20, 20] },
      },
      p,
    );
    expect(((r.paint as Json)["line-width"] as unknown[])[4]).toBe(1.2);
  });
});
