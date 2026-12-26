import { describe, expect, it } from "vitest";
import { trazarTrayecto } from "./camara";

/** Un teléfono de 360×640: el mapa mide 320 px y los filtros y los créditos tapan arriba y abajo. */
const base = {
  mapa: { top: 150, bottom: 470, width: 360, height: 320 },
  margen: { arriba: 118, abajo: 36 },
  altoPantalla: 640,
  destino: { x: 180, y: 201 },
  cambioDeZoom: 0,
  conHoja: false,
};

describe("trazarTrayecto", () => {
  it("sin hoja el destino queda en el centro de la parte libre", () => {
    expect(trazarTrayecto(base)).toEqual({ modo: "deslizar", duration: 400, offset: [0, 0] });
  });

  it("con la hoja el destino sube, sin meterse debajo de los filtros", () => {
    const [, dy] = trazarTrayecto({ ...base, conHoja: true }).offset;
    const y = base.margen.arriba + (320 - 118 - 36) / 2 + dy;
    expect(dy).toBeLessThan(0);
    expect(y).toBeGreaterThanOrEqual(base.margen.arriba + 40);
  });

  it("si hay que acercarse, vuela; con el mapa fuera de la pantalla, salta", () => {
    expect(trazarTrayecto({ ...base, cambioDeZoom: 3 }).modo).toBe("volar");
    const fuera = { ...base.mapa, top: -900, bottom: -580 };
    expect(trazarTrayecto({ ...base, mapa: fuera }).duration).toBe(0);
  });
});
