import { describe, expect, it } from "vitest";
import { conFotosPropias, estadoDeMisReportes, sinDuenio, notaDeActividad } from "./mis-reportes";
import type { Reporte } from "./tipos";

const aviso = (cambios: Partial<Reporte>) =>
  ({ id: "a", evidencia: null, esMio: false, corroboradoPorMi: false, ...cambios }) as Reporte;
const foto = { cid: "c", miniatura: "data:image/jpeg;base64,x", bytes: 10, simulado: true };

describe("estadoDeMisReportes", () => {
  it("solo se cuenta la lista leída para quien mira (V2-090)", () => {
    expect(estadoDeMisReportes({ quien: "yo", leidaPara: "yo", conError: false })).toBe("listo");
    expect(estadoDeMisReportes({ quien: "yo", leidaPara: "otra", conError: false })).toBe("cargando");
    expect(estadoDeMisReportes({ quien: "yo", leidaPara: null, conError: false })).toBe("cargando");
    expect(estadoDeMisReportes({ quien: null, leidaPara: null, conError: false })).toBe("cargando");
  });

  it("si la lectura propia falla se dice; con una anterior de la misma cuenta, sigue valiendo", () => {
    expect(estadoDeMisReportes({ quien: "yo", leidaPara: null, conError: true })).toBe("fallo");
    expect(estadoDeMisReportes({ quien: "yo", leidaPara: "otra", conError: true })).toBe("fallo");
    expect(estadoDeMisReportes({ quien: "yo", leidaPara: "yo", conError: true })).toBe("listo");
  });
});

it("los avisos leídos para otra cuenta no son míos ni los confirmé, y siguen a la vista", () => {
  const lista = sinDuenio([aviso({ esMio: true }), aviso({ id: "b", corroboradoPorMi: true })]);
  expect(lista.map((r) => [r.id, r.esMio, r.corroboradoPorMi])).toEqual([
    ["a", false, false],
    ["b", false, false],
  ]);
});

it("la foto propia vuelve en cada lectura, y otra cuenta no la ve (V2-091)", () => {
  const fotos = new Map([["a", { de: "yo", evidencia: foto }]]);
  const leidos = [aviso({ evidencia: { ...foto, miniatura: null } }), aviso({ id: "b" })];
  expect(conFotosPropias(leidos, fotos, "yo")[0]?.evidencia?.miniatura).toBe(foto.miniatura);
  expect(conFotosPropias(leidos, fotos, "yo")[1]?.evidencia).toBeNull();
  expect(conFotosPropias(leidos, fotos, "otra")[0]?.evidencia?.miniatura).toBeNull();
});

it("Cuenta dice de cuántos días son sus números, y si la lista viene recortada no afirma de más", () => {
  expect(notaDeActividad(false, 123)).toBeNull();
  for (const completa of [null, undefined]) {
    expect(notaDeActividad(true, completa)).toBe("Solo cuenta tus avisos de los últimos 30 días.");
  }
  expect(notaDeActividad(true, 123)).toContain("puede que falten algunos tuyos");
});
