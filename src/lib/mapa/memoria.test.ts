import { describe, expect, it } from "vitest";
import {
  comoAbreElMapa,
  guardarMemoriaMapa,
  leerMemoriaMapa,
  MAPA_NUEVO,
  ZOOM_DISTRITO,
  type MemoriaMapa,
} from "./memoria";

const comas = { lat: -11.93, lng: -77.05 };
const miCuadra = { centro: { lat: -12.1225, lng: -77.0288 }, zoom: 15 };
const usado: MemoriaMapa = {
  filtro: "infraestructura",
  rango: "7d",
  lista: "avisos",
  orden: "cerca",
  referencia: { de: "distrito", nombre: "Comas" },
  vista: miCuadra,
  distrito: "Comas",
  filas: { avisos: 20, sismos: 0 },
  desplazamiento: { pagina: 900, panel: 0 },
};
const enComas = { verLaRed: false, distrito: "Comas", centroDistrito: comas, yo: null };
const sinDistrito = { verLaRed: false, distrito: null, centroDistrito: null, yo: null };

describe("comoAbreElMapa", () => {
  it("la primera vez, el distrito de Inicio; sin distrito, el encuadre de siempre", () => {
    expect(comoAbreElMapa(null, enComas).vista).toEqual({ centro: comas, zoom: ZOOM_DISTRITO });
    expect(comoAbreElMapa(null, sinDistrito)).toEqual(MAPA_NUEVO);
  });

  it("al volver, todo sigue como se dejó aunque haya un distrito en Inicio", () => {
    expect(comoAbreElMapa(usado, enComas)).toEqual(usado);
    expect(comoAbreElMapa({ ...usado, distrito: null }, sinDistrito).vista).toEqual(miCuadra);
  });

  it("otro distrito en Inicio lleva el mapa ahí y arriba, y conserva los filtros", () => {
    const e = comoAbreElMapa({ ...usado, distrito: "Miraflores" }, enComas);
    expect(e.vista?.centro).toEqual(comas);
    expect(e.desplazamiento).toEqual({ pagina: 0, panel: 0 });
    expect(e.filtro).toBe("infraestructura");
  });

  it("quitar el distrito en Inicio no mueve el mapa", () => {
    expect(comoAbreElMapa(usado, sinDistrito).vista).toEqual(miCuadra);
  });

  it("tras publicar empieza de cero: nada viejo esconde el aviso nuevo", () => {
    expect(comoAbreElMapa(usado, { ...enComas, verLaRed: true })).toEqual({
      ...MAPA_NUEVO,
      orden: "recientes",
      distrito: "Comas",
    });
  });
});

it("la lista se ordena desde el distrito de Inicio o, sin él, desde la ubicación si ya se conocía (ADR-146)", () => {
  const yo = { lat: -12.12, lng: -77.03 };
  expect(comoAbreElMapa(null, { ...enComas, yo }).referencia).toEqual({ de: "distrito", nombre: "Comas" });
  expect(comoAbreElMapa(null, { ...sinDistrito, yo }).referencia).toEqual({ de: "ti", punto: yo });
  const antes: MemoriaMapa = { ...usado, distrito: null, referencia: { de: "ti", punto: comas } };
  expect(comoAbreElMapa(antes, { ...sinDistrito, yo }).referencia).toEqual({ de: "ti", punto: yo });
  expect(comoAbreElMapa(antes, sinDistrito).referencia).toEqual(antes.referencia);
});

it("la memoria junta los cambios y arranca vacía", () => {
  expect(leerMemoriaMapa()).toBeNull();
  guardarMemoriaMapa({ filtro: "infraestructura" });
  guardarMemoriaMapa({ rango: "7d" });
  expect(leerMemoriaMapa()).toEqual({ ...MAPA_NUEVO, filtro: "infraestructura", rango: "7d" });
});
