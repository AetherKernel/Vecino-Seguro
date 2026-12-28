"use client";

import { useSyncExternalStore } from "react";

/** Desde aquí el mapa y la lista van lado a lado; es el `lg` de Tailwind. */
export const ANCHO_ESCRITORIO = "(min-width: 64rem)";

/** El teléfono echado también (ADR-147): es la variante `apaisado` de globals.css. */
export const APAISADO =
  "(orientation: landscape) and (max-height: 479px) and (min-width: 600px) and (max-width: 1023px)";

/** En cualquiera de las dos, la ficha va en el panel de la derecha. */
const LADO_A_LADO = `${ANCHO_ESCRITORIO}, ${APAISADO}`;

/** Echado y con la letra grande para el alto que hay (V2-113): es la variante `apretado` de globals.css. */
export const APRETADO = `${APAISADO} and (max-height: 20em)`;

/**
 * Con menos alto, media hoja no deja ver ni la descripción: sube entera, como antes (ADR-151). También en `em`: con
 * la letra al doble hace falta el doble de alto. Con menos de 34,5 em, o con menos de 17,6 em de ancho, donde el nombre
 * y el lugar llegan a cinco renglones, «Ver todo el aviso» quedaba bajo el borde (V2-129). Es lo contrario de la
 * variante `ficha-entera` de globals.css.
 */
export const CABE_MEDIA_HOJA = "(min-height: 501px) and (min-height: 34.5em) and (min-width: 17.6em)";

/**
 * Si el detalle se abre en el panel o en la hoja. Solo para eso: la disposición la decide el CSS,
 * que ya es correcta en el primer dibujo. En el servidor, y al hidratar, responde que no.
 */
export function useEscritorio(): boolean {
  return useSyncExternalStore(suscribirLadoALado, ladoALado, () => false);
}

/** Si la ficha, además, ocupa también la columna del mapa. */
export function useApretado(): boolean {
  return useSyncExternalStore(suscribirApretado, apretado, () => false);
}

/** Si la hoja de detalle se abre a media altura, con el mapa a la vista encima. */
export function useMediaAltura(): boolean {
  return useSyncExternalStore(suscribirMediaHoja, cabeMediaHoja, () => false);
}

const suscribirA = (texto: string) => (avisar: () => void) => {
  const consulta = window.matchMedia(texto);
  consulta.addEventListener("change", avisar);
  return () => consulta.removeEventListener("change", avisar);
};
// Fuera de los hooks: con una función nueva en cada dibujo, React se volvería a suscribir cada vez.
const suscribirLadoALado = suscribirA(LADO_A_LADO);
const suscribirApretado = suscribirA(APRETADO);
const suscribirMediaHoja = suscribirA(CABE_MEDIA_HOJA);
const cabeMediaHoja = () => window.matchMedia(CABE_MEDIA_HOJA).matches;
const ladoALado = () => window.matchMedia(LADO_A_LADO).matches;
const apretado = () => window.matchMedia(APRETADO).matches;
