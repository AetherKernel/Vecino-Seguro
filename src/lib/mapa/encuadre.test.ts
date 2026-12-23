import { describe, expect, it } from "vitest";
import { CENTRO_LIMA, centroInicial } from "./encuadre";

const aviso = (lat: number, lng: number) => ({ coordenada: { lat, lng } });

describe("centroInicial", () => {
  it("sin ubicación ni avisos, Lima", () => {
    expect(centroInicial(null, [])).toEqual(CENTRO_LIMA);
  });

  it("con ubicación, la ubicación, estén los avisos donde estén", () => {
    const yo = { lat: -12.12, lng: -77.03 };
    expect(centroInicial(yo, [aviso(-11.9, -77.05)])).toEqual(yo);
  });

  it("sin ubicación, la mediana de los avisos y no el primero", () => {
    const c = centroInicial(null, [aviso(-11.9, -77.0), aviso(-12.1, -77.1), aviso(-12.0, -77.05)]);
    expect(c).toEqual({ lat: -12.0, lng: -77.05 });
  });

  it("no depende del orden en que llegaron los avisos", () => {
    const a = [aviso(-11.9, -77.0), aviso(-12.1, -77.1), aviso(-12.0, -77.05), aviso(-12.2, -77.0)];
    expect(centroInicial(null, a)).toEqual(centroInicial(null, [...a].reverse()));
  });
});
