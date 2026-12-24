import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { htmlDeContacto } from "./contacto";
import { CATEGORIAS } from "@/lib/categorias";
import { ESTILOS_INCLUIDOS } from "@/lib/estilos/catalogo";
import { razonContraste } from "@/lib/estilos/contraste";
import { COLORES_CATEGORIA } from "@/lib/estilos/fijos";
import { imagenDeCategoria, LADO_MARCA, RADIO_PUNTO, svgDeCategoria } from "./marcas";

const hexEn = (i: ReturnType<typeof imagenDeCategoria>, x: number, y: number) => {
  const p = (Math.floor(y) * i.width + Math.floor(x)) * 4;
  return { hex: "#" + [...i.data.slice(p, p + 3)].map((v) => v.toString(16).padStart(2, "0")).join(""), alfa: i.data[p + 3] };
};

describe("el punto de un aviso en el mapa (ADR-128)", () => {
  it("lleva el color fijo de su categoría en los dos esquemas, y el contorno con el fondo del estilo", () => {
    for (const e of ESTILOS_INCLUIDOS) {
      for (const { id } of CATEGORIAS) {
        const color = COLORES_CATEGORIA[e.esquema][id];
        const i = imagenDeCategoria(id, color, e.colores.fondo, 2);
        const c = LADO_MARCA; // el centro, a densidad 2
        // Cerca del borde inferior del disco no hay dibujo.
        expect(hexEn(i, c, c + (RADIO_PUNTO - 1) * 2), `${e.id} ${id}`).toEqual({ hex: color, alfa: 255 });
        expect(hexEn(i, c, c + (RADIO_PUNTO + 1.2) * 2)).toEqual({ hex: e.colores.fondo, alfa: 255 });
        expect(hexEn(i, 0, 0).alfa).toBe(0);
      }
    }
  });

  it("el icono se ve sobre su color (3:1) y es distinto en cada categoría", () => {
    for (const e of ESTILOS_INCLUIDOS)
      for (const color of Object.values(COLORES_CATEGORIA[e.esquema]))
        expect(razonContraste(e.colores.fondo, color), e.id).toBeGreaterThanOrEqual(3);

    // Con el mismo color, solo la forma las separa.
    const dibujos = CATEGORIAS.map(({ id }) => imagenDeCategoria(id, "#ffffff", "#000000", 2));
    for (const [a, b] of [[0, 1], [0, 2], [1, 2]] as const) {
      let distintos = 0;
      for (let p = 0; p < dibujos[a]!.data.length; p += 4)
        if (Math.abs(dibujos[a]!.data[p]! - dibujos[b]!.data[p]!) > 128) distintos++;
      expect(distintos, `${a}/${b}`).toBeGreaterThan(80);
    }
  });

  it("mide lo mismo en px con cualquier densidad de pantalla", () => {
    for (const densidad of [2, 3]) {
      const i = imagenDeCategoria("infraestructura", "#ffffff", "#000000", densidad);
      expect([i.width, i.height, i.data.length]).toEqual([
        LADO_MARCA * densidad,
        LADO_MARCA * densidad,
        (LADO_MARCA * densidad) ** 2 * 4,
      ]);
    }
  });

  it("el mapa de respaldo usa el mismo dibujo, y ninguno de los dos depende solo del color", () => {
    const svgs = CATEGORIAS.map((c) => svgDeCategoria(c.id));
    expect(new Set(svgs).size).toBe(CATEGORIAS.length);
    for (const s of svgs) expect(s).toMatch(/^<svg [^>]*stroke="currentColor"[^>]*aria-hidden="true"><path d="M[^"]+"\/><\/svg>$/);
    const leer = (f: string) => readFileSync(join(process.cwd(), "src/components/mapa", f), "utf8");
    expect(leer("MapaLeaflet.tsx")).toContain("${svgDeCategoria(categoria)}");
    expect(leer("mapcn/mapa.tsx")).toContain('"icon-image": ["concat", imagenDe(""), ["get", "categoria"]]');
  });
});

describe("contactos del Círculo en el mapa", () => {
  it("van con el color del texto y, en riesgo, con el de alerta; nunca con el de la marca", () => {
    for (const f of ["MapaLeaflet.tsx", "MapaMapLibre.tsx"]) {
      const s = readFileSync(join(process.cwd(), "src/components/mapa", f), "utf8");
      expect(s, f).toContain("htmlDeContacto(");
      expect(s, f).not.toMatch(/marca\)|\.marca\b/);
    }
    expect(htmlDeContacto("Rosa", false)).toContain("--color-contacto:var(--color-texto)");
    expect(htmlDeContacto("Rosa", true)).toContain("--color-contacto:var(--color-alerta)");
    for (const riesgo of [false, true]) expect(htmlDeContacto("Rosa", riesgo)).not.toContain("color-marca");
    // En `pathOptions` la clase no llega al círculo de Leaflet y el color no sigue al estilo.
    const leaflet = readFileSync(join(process.cwd(), "src/components/mapa/MapaLeaflet.tsx"), "utf8");
    expect(leaflet).not.toMatch(/className: (?:"radio|contacto)/);
    expect(leaflet).toContain('className="radio-precision"');
    const css = readFileSync(join(process.cwd(), "src/app/globals.css"), "utf8");
    expect(css).toMatch(/\.radio-contacto \{\s*stroke: var\(--color-texto\);\s*fill: var\(--color-texto\);/);
  });
});
