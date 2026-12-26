import { describe, expect, it } from "vitest";
import { claveDeOrden, desdeTi, distanciaAproximada, ordenarAvisos, textoDeOrden } from "./orden";

const yo = { lat: -12.1225, lng: -77.0288 };
const aviso = (id: string, zonaNombre: string, lat: number, lng: number) => ({
  id,
  zonaNombre,
  coordenada: { lat, lng },
});
/** Del más reciente al más antiguo, como llegan. */
const avisos = [
  aviso("sjl", "San Juan de Lurigancho", -11.98, -77.0),
  aviso("miraflores", "Miraflores", -12.121, -77.03),
  aviso("comas", "Cerca de Comas", -11.93, -77.05),
  aviso("misma esquina", "Comas", -12.121, -77.03),
];
const ids = (lista: { reporte: { id: string } }[]) => lista.map((x) => x.reporte.id);

describe("ordenarAvisos", () => {
  it("con la ubicación, del más cercano al más lejano; en un empate manda el más reciente", () => {
    const lista = ordenarAvisos(avisos, desdeTi(yo, 12));
    expect(ids(lista)).toEqual(["miraflores", "misma esquina", "sjl", "comas"]);
    expect(lista[0]?.distancia).toBe("a unos 200 m");
  });

  it("con un margen amplio ordena igual, pero no dice una distancia que puede ser falsa", () => {
    const lista = ordenarAvisos(avisos, desdeTi(yo, 5000));
    expect(ids(lista)).toEqual(["miraflores", "misma esquina", "sjl", "comas"]);
    expect(lista.every((x) => x.distancia === undefined)).toBe(true);
  });

  it("con un distrito, primero los que lo dicen en su tarjeta, sin distancia", () => {
    const lista = ordenarAvisos(avisos, { de: "distrito", nombre: "Comas" });
    expect(ids(lista)).toEqual(["comas", "misma esquina", "sjl", "miraflores"]);
    expect(lista.every((x) => x.distancia === undefined)).toBe(true);
  });

  it("sin ubicación ni distrito, el orden de siempre", () => {
    expect(ids(ordenarAvisos(avisos, null))).toEqual(avisos.map((a) => a.id));
  });
});

it("la distancia se redondea a 100 m y nunca promete menos", () => {
  expect([0, 40, 260, 940, 960, 1240, 11_980].map(distanciaAproximada)).toEqual([
    "a unos 100 m", "a unos 100 m", "a unos 300 m", "a unos 900 m", "a unos 1 km", "a unos 1,2 km", "a unos 12 km",
  ]);
});

it("el título dice cómo está ordenada, y otra ubicación es otro orden", () => {
  expect(textoDeOrden(desdeTi(yo, 12))).toBe("más cerca de ti primero");
  expect(textoDeOrden({ de: "distrito", nombre: "Comas" })).toBe("primero Comas");
  expect(claveDeOrden(desdeTi(yo, 12))).not.toBe(claveDeOrden(desdeTi({ ...yo, lat: -12 }, 12)));
  expect(claveDeOrden(null)).toBe("recientes");
});
