import type { EstadoDeLaUbicacion } from "./circulo-compartir";

export type RespuestaDelGps =
  | { sinDistrito: "denegada" | "error" | "fuera" }
  | { distrito: string }
  | null;

/**
 * El distrito que se puede proponer sin haber preguntado nada: solo con una lectura de ahora, que existe si
 * el permiso ya estaba dado (ADR-169). `null` si no hay, o si cae fuera de la cobertura.
 */
export const distritoPropuesto = (
  zona: { distrito: string | null } | null,
  sinLecturaDesde: number | null,
): string | null => (sinLecturaDesde === null ? (zona?.distrito ?? null) : null);

/**
 * En qué quedó «Usar mi ubicación». null mientras se espera; cualquier otra respuesta cierra el pedido,
 * para que una lectura posterior no cambie el distrito (V2-117).
 */
export function respuestaDelGps(
  estado: EstadoDeLaUbicacion,
  zona: { distrito: string | null } | null,
  sinLecturaDesde: number | null,
): RespuestaDelGps {
  if (estado === "denegada" || estado === "error") return { sinDistrito: estado };
  // Con el GPS fallando, el punto guardado es el último conocido: se espera una lectura.
  if (!zona || sinLecturaDesde !== null) return null;
  return zona.distrito ? { distrito: zona.distrito } : { sinDistrito: "fuera" };
}
