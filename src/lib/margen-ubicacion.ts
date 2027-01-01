import { MARGEN_AMPLIO_M } from "./mapa/encuadre";
import { enCientos } from "./mapa/orden";

/** Con más margen que esto, el punto no dice de qué distrito es ni qué hospital queda cerca (ADR-175). */
export const MARGEN_SIN_DISTRITO_M = 5_000;

export const puntoDemasiadoImpreciso = (precisionM: number | null): boolean =>
  precisionM !== null && precisionM > MARGEN_SIN_DISTRITO_M;

/** La frase del Mapa, «puede fallar por unos 5 km»; null si el margen no es amplio. */
export const fraseDeMargen = (precisionM: number | null | undefined): string | null =>
  typeof precisionM === "number" && precisionM > MARGEN_AMPLIO_M
    ? `puede fallar por unos ${enCientos(precisionM)}`
    : null;

/** El nombre accesible de un familiar en el mapa: dice lo mismo que se dibuja. */
export const nombreEnElMapa = (c: { nombre: string; enRiesgo: boolean; margenM: number | null }): string => {
  const margen = fraseDeMargen(c.margenM);
  return `${c.nombre}, comparte su ubicación${margen ? `, que ${margen}` : ""}${c.enRiesgo ? ", con un aviso cerca" : ""}`;
};

/** Lo que hay que decir antes de dar distancias desde el punto de este teléfono (ADR-159). */
export function avisosDelPunto(precisionM: number | null, sinLecturaDesde: number | null): string[] {
  const margen = fraseDeMargen(precisionM);
  return [
    ...(sinLecturaDesde === null
      ? []
      : ["No tenemos tu ubicación de ahora: las distancias salen del último punto conocido."]),
    ...(margen === null ? [] : [`Ubicación aproximada: ${margen}. Las distancias pueden no ser esas.`]),
  ];
}
