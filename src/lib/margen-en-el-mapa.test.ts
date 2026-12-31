import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { nombreEnElMapa } from "./margen-ubicacion";

const leer = (f: string) => readFileSync(join(process.cwd(), "src/components/mapa", f), "utf8");

describe("el margen de un familiar en el Mapa (V2-161)", () => {
  it("su nombre accesible dice cuánto puede fallar, y nada si no hay margen amplio", () => {
    const beto = { nombre: "Beto", enRiesgo: false, margenM: null };
    expect(nombreEnElMapa(beto)).toBe("Beto, comparte su ubicación");
    expect(nombreEnElMapa({ ...beto, margenM: 1800, enRiesgo: true })).toBe(
      "Beto, comparte su ubicación, que puede fallar por unos 1,8 km, con un aviso cerca",
    );
  });

  it("los dos mapas dibujan el margen o el radio de aviso, nunca los dos, y el margen va a trazos", () => {
    const [maplibre, leaflet] = [leer("MapaMapLibre.tsx"), leer("MapaLeaflet.tsx")];
    expect(maplibre).toContain("radioM: c.margenM ?? c.radioAvisoM,");
    expect(maplibre).toContain('filter: ["in", ["get", "tipo"], ["literal", ["aviso", "margen"]]],');
    expect(maplibre).toContain('["aviso", "margen"], 0, 0.6]');
    expect(leaflet).toContain("radius={contacto.margenM ?? contacto.radioAvisoM}");
    expect(leaflet).toContain('dashArray: contacto.margenM !== null ? "5 4" : undefined,');
    for (const s of [maplibre, leaflet]) expect(s).toMatch(/nombreEnElMapa\((c|contacto)\)/);
  });

  it("la pantalla lo dice con la misma frase que la ficha y solo si es amplio", () => {
    const mapa = leer("MapaReportes.tsx");
    expect(mapa).toMatch(/c\.margenM === null \? null : \(\s*<p[^>]*>\s*La ubicación de \{c\.nombre\} \{fraseDeMargen\(c\.margenM\)\}/);
    expect(mapa).toContain("margenM: fraseDeMargen(contacto.precisionM) === null ? null");
  });
});
