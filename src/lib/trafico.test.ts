import { describe, expect, it } from "vitest";
import { centroParaTrafico, CENTRO_DE_LIMA, urlTrafico } from "./trafico";

describe("trafico", () => {
  it("el enlace enciende la capa de trafico de Google Maps", () => {
    expect(urlTrafico({ lat: -12.1, lng: -77.02 })).toBe(
      "https://www.google.com/maps/@-12.1,-77.02,13z/data=!5m1!1e1",
    );
  });

  it("sin ubicacion usa el centro de Lima", () => {
    expect(centroParaTrafico(null)).toEqual(CENTRO_DE_LIMA);
  });

  it("con ubicacion nunca envia la coordenada exacta, solo el centro del distrito", () => {
    const exacta = { lat: -12.04637, lng: -77.04281 };
    const centro = centroParaTrafico(exacta);
    expect(centro).not.toEqual(exacta);
    expect(urlTrafico(centro)).not.toContain(String(exacta.lat));
    expect(urlTrafico(centro)).not.toContain(String(exacta.lng));
  });

  it("lejos de Lima cae al centro de Lima en vez de apuntar a otro distrito", () => {
    expect(centroParaTrafico({ lat: -13.5, lng: -71.97 })).toEqual(CENTRO_DE_LIMA);
  });
});
