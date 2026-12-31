import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import estilos from "@/data/estilos.json";
import { razonContraste } from "@/lib/estilos/contraste";
import { BORDE_RADIO, htmlDeContacto } from "./contacto";

const leer = (ruta: string) => readFileSync(join(process.cwd(), ruta), "utf8");

describe("contacto del Círculo en el mapa", () => {
  it("con un aviso cerca lleva un «!», no solo otro color", () => {
    const sinColor = (html: string) => html.replace(/<div [^>]*>/, "").replace("</div>", "");
    expect(sinColor(htmlDeContacto("Rosa", false))).toBe("R");
    expect(htmlDeContacto("Rosa", true)).toMatch(/>!<\/span>/);
  });

  it("el «!» se lee en los cinco estilos", () => {
    expect(htmlDeContacto("Rosa", true)).toMatch(/border-fondo bg-alerta [^"]*text-fondo/);
    expect(estilos).toHaveLength(5);
    for (const e of estilos) {
      expect(razonContraste(e.colores.alerta, e.colores.fondo), e.nombre).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("los dos mapas usan el mismo marcador y el mismo borde del radio", () => {
    for (const ruta of ["src/components/mapa/MapaMapLibre.tsx", "src/components/mapa/MapaLeaflet.tsx"]) {
      expect(leer(ruta), ruta).toContain("htmlDeContacto(");
      expect(leer(ruta), ruta).toContain("BORDE_RADIO");
    }
    expect(BORDE_RADIO.alerta).toBeGreaterThanOrEqual(2 * BORDE_RADIO.contacto);
  });

  it("quien tiene un aviso cerca queda por encima, y el mapa ligero actualiza su nombre", () => {
    expect(leer("src/components/mapa/MapaMapLibre.tsx")).toContain('if (c.enRiesgo) area.style.zIndex = "1"');
    const leaflet = leer("src/components/mapa/MapaLeaflet.tsx");
    expect(leaflet).toContain("zIndexOffset={contacto.enRiesgo ? 750 : 500}");
    expect(leaflet).toContain("key={`${contacto.id}-${nombreEnElMapa(contacto)}`}");
  });

  it("un nombre raro no rompe el marcador ni mete HTML", () => {
    expect(htmlDeContacto("<img>", false)).toContain(">&lt;</div>");
    expect(htmlDeContacto("", false)).toContain(">?</div>");
    expect(htmlDeContacto(" ñata", false)).toContain(">Ñ</div>");
  });
});
