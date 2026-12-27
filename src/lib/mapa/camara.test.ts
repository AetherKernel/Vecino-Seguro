import { describe, expect, it } from "vitest";
import { HOJA, trazarTrayecto } from "./camara";

/** Un teléfono de 360×640: el mapa mide 320 px y los filtros y los créditos tapan arriba y abajo. */
const base = {
  mapa: { top: 150, bottom: 470, width: 360, height: 320 },
  margen: { arriba: 118, abajo: 36 },
  altoPantalla: 640,
  destino: { x: 180, y: 201 },
  cambioDeZoom: 0,
  hoja: 0,
};

describe("trazarTrayecto", () => {
  it("sin hoja el destino queda en el centro de la parte libre", () => {
    expect(trazarTrayecto(base)).toEqual({ modo: "deslizar", duration: 400, offset: [0, 0] });
  });

  /** Dónde queda el punto en la pantalla. */
  const alto = (caso: typeof base) =>
    caso.mapa.top + caso.margen.arriba + (caso.mapa.height - caso.margen.arriba - caso.margen.abajo) / 2 + trazarTrayecto(caso).offset[1];

  it("con la hoja a media altura el punto queda a la vista: bajo los filtros y sobre ella, con aire", () => {
    // La página ya subió hasta el mapa.
    const telefono = { ...base, hoja: HOJA.media, mapa: { ...base.mapa, top: 0, bottom: 320 } };
    const tableta = {
      ...telefono,
      altoPantalla: 1024,
      mapa: { top: 0, bottom: 594, width: 768, height: 594 },
    };
    for (const caso of [telefono, tableta]) {
      expect(alto(caso)).toBeGreaterThanOrEqual(caso.margen.arriba + 40);
      expect(alto(caso)).toBeLessThanOrEqual(caso.altoPantalla * (1 - HOJA.media) - 40);
    }
  });

  it("en una pantalla baja la hoja sube entera y el punto se queda dentro del mapa", () => {
    const bajo = {
      ...base,
      hoja: HOJA.entera,
      altoPantalla: 360,
      mapa: { top: 0, bottom: 200, width: 568, height: 200 },
      margen: { arriba: 60, abajo: 36 },
    };
    expect(alto(bajo)).toBeGreaterThan(0);
    expect(alto(bajo)).toBeLessThan(200);
  });

  it("si hay que acercarse, vuela; con el mapa fuera de la pantalla, salta", () => {
    expect(trazarTrayecto({ ...base, cambioDeZoom: 3 }).modo).toBe("volar");
    const fuera = { ...base.mapa, top: -900, bottom: -580 };
    expect(trazarTrayecto({ ...base, mapa: fuera }).duration).toBe(0);
  });
});
