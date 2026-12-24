import { describe, expect, it } from "vitest";
import { COLORES_CATEGORIA } from "@/lib/estilos/fijos";
import { distanciaMetros } from "@/lib/geo";
import type { Reporte } from "@/lib/tipos";
import { avisosAGeoJSON, circuloAPoligono, circulosAGeoJSON } from "./geojson";

function aviso(
  id: string,
  lat: number,
  lng: number,
  categoria: Reporte["categoria"] = "actividad_sospechosa",
): Reporte {
  return {
    id,
    categoria,
    coordenada: { lat, lng },
    zonaNombre: "Miraflores",
  } as unknown as Reporte;
}

describe("avisosAGeoJSON", () => {
  it("un punto por aviso, con el color real de su categoría y esquema", () => {
    const rs = [aviso("a", -12.122, -77.03), aviso("b", -12.13, -77.04, "sismo_sentido")];
    const claro = avisosAGeoJSON(rs, "claro", (c) => c);
    expect(claro.features).toHaveLength(2);
    expect(claro.features[0]?.properties.color).toBe(COLORES_CATEGORIA.claro.actividad_sospechosa);
    expect(claro.features[1]?.properties.color).toBe(COLORES_CATEGORIA.claro.sismo_sentido);
    const oscuro = avisosAGeoJSON(rs, "oscuro", (c) => c);
    expect(oscuro.features[0]?.properties.color).toBe(
      COLORES_CATEGORIA.oscuro.actividad_sospechosa,
    );
    expect(claro.features[0]?.properties.nombre).toBe("actividad_sospechosa en Miraflores");
  });

  it("los avisos que comparten celda se separan unos ~20 m, y los aislados no se mueven", () => {
    const mismos = [
      aviso("a", -12.122, -77.03),
      aviso("b", -12.122, -77.03),
      aviso("c", -12.122, -77.03),
    ];
    const aparte = aviso("z", -12.2, -77.1);
    const col = avisosAGeoJSON([...mismos, aparte], "oscuro", (c) => c);
    const pts = col.features.map((f) => f.geometry.coordinates);
    const dist = (i: number, j: number) =>
      distanciaMetros({ lat: pts[i]![1], lng: pts[i]![0] }, { lat: pts[j]![1], lng: pts[j]![0] });
    expect(dist(0, 1)).toBeGreaterThan(5);
    expect(dist(0, 2)).toBeGreaterThan(5);
    expect(dist(1, 2)).toBeGreaterThan(5);
    for (const [i, j] of [
      [0, 1],
      [0, 2],
      [1, 2],
    ] as const)
      expect(dist(i, j)).toBeLessThan(60);
    expect(pts[3]).toEqual([-77.1, -12.2]);
  });

  it("sin avisos, una colección vacía", () => {
    expect(avisosAGeoJSON([], "oscuro", (c) => c).features).toEqual([]);
  });
});

describe("círculos", () => {
  it("el polígono está a la distancia pedida del centro y se cierra", () => {
    const centro = { lat: -12.05, lng: -77.03 };
    const anillo = circuloAPoligono(centro, 300, 32);
    expect(anillo).toHaveLength(33);
    expect(anillo[0]).toEqual(anillo[32]);
    for (const [lng, lat] of anillo) {
      expect(distanciaMetros(centro, { lat, lng })).toBeGreaterThan(299);
      expect(distanciaMetros(centro, { lat, lng })).toBeLessThan(301);
    }
  });

  it("cada círculo lleva su tipo para elegir el color", () => {
    const col = circulosAGeoJSON([
      { centro: { lat: -12.05, lng: -77.03 }, radioM: 100, tipo: "contacto" },
      { centro: { lat: -12.06, lng: -77.04 }, radioM: 50, tipo: "alerta" },
    ]);
    expect(col.features.map((f) => f.properties.tipo)).toEqual(["contacto", "alerta"]);
    expect(col.features[0]?.geometry.type).toBe("Polygon");
  });
});
