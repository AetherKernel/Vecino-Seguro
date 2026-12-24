import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { recolorearEstiloMapa, traducirAtribucion } from "./recolorear";
import { paletaMapa } from "./paleta";
import { ESTILOS_INCLUIDOS } from "@/lib/estilos/catalogo";

const ATRIBUCION =
  '<a href="https://openfreemap.org" target="_blank">OpenFreeMap</a> <a href="https://www.openmaptiles.org/" target="_blank">&copy; OpenMapTiles</a> Data from <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap</a>';

const estilo = {
  version: 8,
  sources: { openmaptiles: { type: "vector", attribution: ATRIBUCION }, otra: { type: "geojson" } },
  layers: [],
};

describe("atribución del mapa en español (V2-013)", () => {
  it("traduce «Data from» y deja intactos los nombres y los enlaces", () => {
    const t = traducirAtribucion(estilo) as typeof estilo;
    const texto = t.sources.openmaptiles.attribution;
    expect(texto).toContain("Datos de ");
    expect(texto).not.toContain("Data from");
    expect(texto).toContain('href="https://openfreemap.org"');
    expect(texto).toContain('href="https://www.openstreetmap.org/copyright"');
    expect(texto).toContain("OpenStreetMap</a>");
    expect(texto).toContain("OpenMapTiles");
  });

  it("no toca una fuente sin atribución ni muta el original", () => {
    const t = traducirAtribucion(estilo) as typeof estilo;
    expect(t.sources.otra).toEqual({ type: "geojson" });
    expect(estilo.sources.openmaptiles.attribution).toContain("Data from");
  });

  it("el estilo recoloreado también sale traducido", () => {
    const r = recolorearEstiloMapa(estilo, paletaMapa(ESTILOS_INCLUIDOS[0]!)) as typeof estilo;
    expect(r.sources.openmaptiles.attribution).toContain("Datos de");
  });
});

describe("atribución en español también cuando la precarga falla (V2-023)", () => {
  it("traducirTextoAtribucion cambia solo «Data from»", async () => {
    const { traducirTextoAtribucion } = await import("./atribucion-dom");
    expect(traducirTextoAtribucion("© OpenMapTiles Data from ")).toBe("© OpenMapTiles Datos de ");
    expect(traducirTextoAtribucion("OpenStreetMap")).toBe("OpenStreetMap");
  });

  it("el mapa observa la atribución sin importar cómo llegó el estilo", () => {
    const fuente = readFileSync(new URL("../../components/mapa/mapcn/mapa.tsx", import.meta.url), "utf8");
    expect(fuente).toContain("observarAtribucion(contenedor.current)");
    expect(fuente).toContain("dejarDeTraducir?.()");
  });
});
