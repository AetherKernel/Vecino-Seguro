import { origenMapaBase } from "../../../scripts/mapa-origen.mjs";
import type { MapaBase } from "@/lib/estilos/tipos";

/**
 * Servidor del mapa base (ADR-119). `NEXT_PUBLIC_MAPA_BASE` se incrusta en el build; la CSP
 * (next.config.ts) lee la misma variable con la misma regla, así que lo que la app pide y lo
 * que la CSP permite nunca se separan.
 */
export const ORIGEN_MAPA: string = origenMapaBase(process.env.NEXT_PUBLIC_MAPA_BASE);

/** Dirección del estilo vectorial de un mapa base de la lista cerrada. */
export function urlEstiloMapa(mapaBase: MapaBase, origen: string = ORIGEN_MAPA): string {
  return `${origen}/styles/${mapaBase}`;
}
