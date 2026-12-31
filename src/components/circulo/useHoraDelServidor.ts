"use client";

import { useSyncExternalStore } from "react";
import { horaDelServidor, relojDelServidor } from "@/lib/hora-servidor";

/** Vuelve a dibujar cuando se sabe la hora del servidor. El número cambia cada vez que eso pasa. */
export const useVecesQueSeSupoLaHora = (): number =>
  useSyncExternalStore(relojDelServidor.alSaberla, relojDelServidor.vecesSabida, () => 0);

/** La hora del servidor al dibujar, o null si no se sabe (ADR-173). */
export function useHoraDelServidor(): number | null {
  useVecesQueSeSupoLaHora();
  return horaDelServidor();
}
