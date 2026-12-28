import { describe, expect, it } from "vitest";
import { coordenadaDeDistrito, listaDistritos } from "@/lib/zonas";
import { corrimientos, margenDeNombres, posiciones, type Distrito } from "./nombres";

const en = (nombre: string, lat: number, lng = -77): Distrito => ({ nombre, coordenada: { lat, lng } });
const lima: Distrito[] = listaDistritos().flatMap((nombre) => {
  const coordenada = coordenadaDeDistrito(nombre);
  return coordenada ? [{ nombre, coordenada }] : [];
});

describe("cuánto puede correrse el nombre de un distrito (ADR-161)", () => {
  it("un distrito solo puede subir y bajar todo", () => {
    expect(margenDeNombres([en("Ancón", -11.77)])[0]).toMatchObject({ z8: "33", z12: "33" });
  });

  it("no se corre hacia un vecino pegado, pero sí hacia el lado libre", () => {
    const [norte, sur] = margenDeNombres([en("Norte", -12), en("Sur", -12.02)]);
    expect(norte!.z9).toBe("30");
    expect(sur!.z9).toBe("03");
  });

  it("al acercar el mapa nunca pierde margen: el nombre que faltaba vuelve", () => {
    for (const m of margenDeNombres(lima)) {
      const niveles = [m.z8!, m.z9!, m.z10!, m.z11!, m.z12!];
      for (let i = 1; i < niveles.length; i++)
        for (const lado of [0, 1]) expect(Number(niveles[i]![lado])).toBeGreaterThanOrEqual(Number(niveles[i - 1]![lado]));
    }
  });

  it("con Lima entera, Barranco no baja hacia Chorrillos ni Bellavista hacia La Perla", () => {
    const margen = margenDeNombres(lima);
    for (const nombre of ["Barranco", "Bellavista"])
      expect(margen[lima.findIndex((d) => d.nombre === nombre)]!.z9, nombre).toMatch(/0$/);
  });
});

describe("posiciones que prueba el mapa", () => {
  it("primero en su sitio y luego de la más cercana a la más lejana, nunca a los lados", () => {
    expect(posiciones(0, 0)).toEqual(["center", [0, 0]]);
    expect(posiciones(1, 2)).toEqual(["center", [0, 0], "top", [0, 0.4], "bottom", [0, -0.4], "top", [0, 1.2]]);
    expect(JSON.stringify(posiciones(3, 3))).not.toMatch(/left|right/);
  });

  it("la expresión lee el margen del nivel del mapa", () => {
    const e = corrimientos() as unknown[];
    expect(e.slice(0, 2)).toEqual(["step", ["zoom"]]);
    expect(e.filter((x) => typeof x === "number")).toEqual([9, 10, 11, 12]);
    expect((e[2] as unknown[]).slice(0, 2)).toEqual(["match", ["get", "z8"]]);
  });
});
