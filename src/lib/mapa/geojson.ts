import { colorDeCategoria } from "@/lib/estilos/fijos";
import type { Esquema } from "@/lib/estilos/tipos";
import { posicionesParaMapa } from "@/lib/geo";
import type { Coordenada, Reporte } from "@/lib/tipos";

/**
 * De los datos de la app a lo que dibuja MapLibre (ADR-119). Funciones puras, sin React ni
 * `window`: todo lo que decide qué se ve en el mapa se puede probar sin navegador.
 */

export interface PropiedadesAviso {
  id: string;
  categoria: string;
  /** Color real de la categoría para el esquema activo (MapLibre no lee variables CSS). */
  color: string;
  nombre: string;
}

export interface FeaturePunto<P> {
  type: "Feature";
  properties: P;
  geometry: { type: "Point"; coordinates: [number, number] };
}

export interface ColeccionPuntos<P> {
  type: "FeatureCollection";
  features: FeaturePunto<P>[];
}

/**
 * Los avisos como puntos. Las posiciones salen de `posicionesParaMapa`: los avisos que
 * comparten celda de ~110 m se reparten en ~20 m solo en pantalla, igual que en el mapa de
 * respaldo (ADR-115). La coordenada guardada no cambia.
 */
export function avisosAGeoJSON(
  reportes: readonly Reporte[],
  esquema: Esquema,
  nombreDeCategoria: (id: Reporte["categoria"]) => string,
): ColeccionPuntos<PropiedadesAviso> {
  const posiciones = posicionesParaMapa([...reportes]);
  return {
    type: "FeatureCollection",
    features: reportes.map((r) => {
      const p = posiciones.get(r.id) ?? r.coordenada;
      return {
        type: "Feature",
        properties: {
          id: r.id,
          categoria: r.categoria,
          color: colorDeCategoria(r.categoria, esquema),
          nombre: `${nombreDeCategoria(r.categoria)} en ${r.zonaNombre}`,
        },
        geometry: { type: "Point", coordinates: [p.lng, p.lat] },
      };
    }),
  };
}

const RADIO_TIERRA_M = 6_371_008.8;

/** Polígono aproximado de un círculo de `radioM` metros (para el radio de aviso y la precisión del GPS). */
export function circuloAPoligono(
  centro: Coordenada,
  radioM: number,
  pasos = 64,
): [number, number][] {
  const lat = (centro.lat * Math.PI) / 180;
  const lng = (centro.lng * Math.PI) / 180;
  const d = radioM / RADIO_TIERRA_M;
  const anillo: [number, number][] = [];
  for (let i = 0; i <= pasos; i++) {
    const rumbo = (2 * Math.PI * (i % pasos)) / pasos;
    const lat2 = Math.asin(
      Math.sin(lat) * Math.cos(d) + Math.cos(lat) * Math.sin(d) * Math.cos(rumbo),
    );
    const lng2 =
      lng +
      Math.atan2(
        Math.sin(rumbo) * Math.sin(d) * Math.cos(lat),
        Math.cos(d) - Math.sin(lat) * Math.sin(lat2),
      );
    anillo.push([(lng2 * 180) / Math.PI, (lat2 * 180) / Math.PI]);
  }
  return anillo;
}

export interface PropiedadesCirculo {
  /** `alerta` rojo, `contacto` verde de marca, `precision` azul de info. */
  tipo: "alerta" | "contacto" | "precision";
}

export interface CirculoEnMapa {
  centro: Coordenada;
  radioM: number;
  tipo: PropiedadesCirculo["tipo"];
}

export interface ColeccionPoligonos {
  type: "FeatureCollection";
  features: {
    type: "Feature";
    properties: PropiedadesCirculo;
    geometry: { type: "Polygon"; coordinates: [number, number][][] };
  }[];
}

export function circulosAGeoJSON(circulos: readonly CirculoEnMapa[]): ColeccionPoligonos {
  return {
    type: "FeatureCollection",
    features: circulos.map((c) => ({
      type: "Feature",
      properties: { tipo: c.tipo },
      geometry: { type: "Polygon", coordinates: [circuloAPoligono(c.centro, c.radioM)] },
    })),
  };
}
