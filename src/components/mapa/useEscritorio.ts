"use client";

import { useSyncExternalStore } from "react";

/** Desde aquí el mapa y la lista van lado a lado; es el `lg` de Tailwind. */
export const ANCHO_ESCRITORIO = "(min-width: 64rem)";

function suscribir(avisar: () => void) {
  const consulta = window.matchMedia(LADO_A_LADO);
  consulta.addEventListener("change", avisar);
  return () => consulta.removeEventListener("change", avisar);
}

/** El teléfono echado también (ADR-147): es la variante `apaisado` de globals.css. */
export const APAISADO =
  "(orientation: landscape) and (max-height: 479px) and (min-width: 600px) and (max-width: 1023px)";

/** En cualquiera de las dos, la ficha va en el panel de la derecha. */
const LADO_A_LADO = `${ANCHO_ESCRITORIO}, ${APAISADO}`;

/**
 * Si el detalle se abre en el panel o en la hoja. Solo para eso: la disposición la decide el CSS,
 * que ya es correcta en el primer dibujo. En el servidor, y al hidratar, responde que no.
 */
export function useEscritorio(): boolean {
  return useSyncExternalStore(
    suscribir,
    () => window.matchMedia(LADO_A_LADO).matches,
    () => false,
  );
}
