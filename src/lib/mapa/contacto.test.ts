import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { BORDE_RADIO, htmlDeContacto } from "./contacto";

const leaflet = readFileSync(join(process.cwd(), "src/components/mapa/MapaLeaflet.tsx"), "utf8");

describe("contacto del Círculo en el mapa (ADR-129)", () => {
  it("con un aviso cerca lleva un «!» y un borde más grueso, no solo otro color", () => {
    const sinColor = (html: string) => html.replace(/<div [^>]*>/, "").replace("</div>", "");
    expect(sinColor(htmlDeContacto("Rosa", false))).toBe("R");
    expect(htmlDeContacto("Rosa", true)).toMatch(/>!<\/span>/);
    expect(BORDE_RADIO.alerta).toBeGreaterThanOrEqual(2 * BORDE_RADIO.contacto);
  });

  it("el mapa lo usa, lo pone por encima y actualiza su nombre accesible", () => {
    expect(leaflet).toContain("htmlDeContacto(nombre, enRiesgo)");
    expect(leaflet).toContain("weight: contacto.enRiesgo ? BORDE_RADIO.alerta : BORDE_RADIO.contacto");
    expect(leaflet).toContain("zIndexOffset={contacto.enRiesgo ? 750 : 500}");
    expect(leaflet).toContain("key={`${contacto.id}-${contacto.enRiesgo}`}");
  });

  it("un nombre raro no rompe el marcador ni mete HTML", () => {
    expect(htmlDeContacto("<img>", false)).toContain(">&lt;</div>");
    expect(htmlDeContacto("", false)).toContain(">?</div>");
    expect(htmlDeContacto(" ñata", false)).toContain(">Ñ</div>");
  });
});
