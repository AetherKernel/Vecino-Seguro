import type { ExpressionSpecification } from "maplibre-gl";
import type { Coordenada } from "@/lib/tipos";
import { aRad, mercatorY } from "./encuadre";

/**
 * Un nombre de distrito que choca con un grupo se corre un poco arriba o abajo; si no cabe, no sale (ADR-161). Aquí
 * se decide cuánto puede correrse cada uno sin que parezca del distrito vecino, que sería peor que no verlo.
 */

/** Los corrimientos que se prueban, en `em`. El mayor libra un grupo que esté justo encima del nombre. */
const PASOS = [0.4, 1.2, 2.2] as const;
/** Los zooms enteros en que esta capa se ve: MapLibre resuelve la posición una vez por nivel. */
const NIVELES = [8, 9, 10, 11, 12] as const;
/** Lo que mide la letra en cada zoom, en px. La capa usa los mismos números. */
export const LETRA_DISTRITOS = { desde: { zoom: 9, px: 11 }, hasta: { zoom: 12, px: 14 } } as const;
/** Ancho máximo de un renglón, en `em`. */
export const ANCHO_NOMBRE = 7;

const letraEn = (zoom: number): number => {
  const { desde, hasta } = LETRA_DISTRITOS;
  const t = Math.min(1, Math.max(0, (zoom - desde.zoom) / (hasta.zoom - desde.zoom)));
  return desde.px + t * (hasta.px - desde.px);
};

/** A cuántos `em` del borde queda el medio del texto: 0,6 por renglón. Una letra mide cerca de 0,55 de ancho. */
const medioAlto = (nombre: string): number =>
  0.6 * (nombre.includes(" ") ? Math.max(1, Math.ceil((nombre.length * 0.55) / ANCHO_NOMBRE)) : 1);

export interface Distrito {
  nombre: string;
  coordenada: Coordenada;
}

/**
 * Cuántos de los `PASOS` puede subir y bajar cada nombre en cada nivel, como dos cifras (`"21"`: dos arriba, uno
 * abajo). Uno vale mientras el medio del texto siga más cerca de su distrito que de cualquier otro.
 */
export function margenDeNombres(distritos: readonly Distrito[]): Array<Record<`z${number}`, string>> {
  const puntos = distritos.map((d) => ({ x: aRad(d.coordenada.lng), y: mercatorY(d.coordenada.lat) }));
  return distritos.map(({ nombre }, i) => {
    const propio = puntos[i]!;
    const margen: Record<`z${number}`, string> = {};
    for (const zoom of NIVELES) {
      const pxPorRad = (512 * 2 ** zoom) / (2 * Math.PI);
      const caben = (sentido: 1 | -1) => {
        const pasa = PASOS.findIndex((paso) => {
          const corrido = ((paso + medioAlto(nombre)) * letraEn(zoom)) / pxPorRad;
          const y = propio.y + sentido * corrido;
          return puntos.some((otro, j) => j !== i && Math.hypot(otro.x - propio.x, otro.y - y) < corrido);
        });
        return pasa === -1 ? PASOS.length : pasa;
      };
      margen[`z${zoom}`] = `${caben(1)}${caben(-1)}`;
    }
    return margen;
  });
}

/** Las posiciones que se prueban con ese margen: en su sitio y luego de la más cercana a la más lejana. */
export function posiciones(arriba: number, abajo: number): Array<string | [number, number]> {
  // El ancla es el lado del texto que toca el punto: `top` lo baja y `bottom` lo sube.
  return PASOS.reduce<Array<string | [number, number]>>(
    (lista, paso, i) => [
      ...lista,
      ...(i < abajo ? ["top", [0, paso] as [number, number]] : []),
      ...(i < arriba ? ["bottom", [0, -paso] as [number, number]] : []),
    ],
    ["center", [0, 0]],
  );
}

/** Lo mismo para MapLibre: lee el margen de cada distrito en el nivel en que está el mapa. */
export function corrimientos(): ExpressionSpecification {
  const cuantos = [...PASOS.keys(), PASOS.length];
  const enNivel = (zoom: number) => [
    "match",
    ["get", `z${zoom}`],
    ...cuantos.flatMap((a) => cuantos.flatMap((b) => [`${a}${b}`, ["literal", posiciones(a, b)]])),
    ["literal", posiciones(0, 0)],
  ];
  const [primero, ...resto] = NIVELES;
  return ["step", ["zoom"], enNivel(primero), ...resto.flatMap((z) => [z, enNivel(z)])] as unknown as ExpressionSpecification;
}
