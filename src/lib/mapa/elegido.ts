import type { NivelContraste } from "@/lib/estilos/tipos";

/** El aviso abierto en el mapa: cuánto lugar abarca de verdad y cuánto se apagan los demás (VS-26). */

/**
 * Lo más lejos que puede estar el lugar real del punto que se guarda: las coordenadas se redondean a 3 decimales
 * (ADR-115) y en Lima la media diagonal de esa cuadrícula es de 78 m.
 */
export const RADIO_APROXIMADO_M = 80;

export const OPACIDAD_DE_LOS_DEMAS = 0.45;

/** En Alto contraste nada se atenúa: al elegido lo marcan su aro y su tamaño. */
export function opacidadDeLosDemas(contraste: NivelContraste): number {
  return contraste === "alto" ? 1 : OPACIDAD_DE_LOS_DEMAS;
}

/** La opacidad de una capa de avisos con `elegido` abierto, como expresión de MapLibre: él entero, los demás menos. */
export function opacidadConElegido(elegido: string | null, contraste: NivelContraste): number | unknown[] {
  const demas = opacidadDeLosDemas(contraste);
  return elegido === null || demas === 1 ? 1 : ["case", ["==", ["get", "id"], elegido], 1, demas];
}
