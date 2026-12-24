"use client";

import { useSyncExternalStore } from "react";

/** Desde aquí el mapa y la lista van lado a lado; es el `lg` de Tailwind. */
export const ANCHO_ESCRITORIO = "(min-width: 64rem)";

function suscribir(avisar: () => void) {
  const consulta = window.matchMedia(ANCHO_ESCRITORIO);
  consulta.addEventListener("change", avisar);
  return () => consulta.removeEventListener("change", avisar);
}

/**
 * Si el detalle se abre en el panel o en la hoja. Solo para eso: la disposición la decide el CSS,
 * que ya es correcta en el primer dibujo. En el servidor, y al hidratar, responde que no.
 */
export function useEscritorio(): boolean {
  return useSyncExternalStore(
    suscribir,
    () => window.matchMedia(ANCHO_ESCRITORIO).matches,
    () => false,
  );
}
