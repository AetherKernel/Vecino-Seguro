import type { EstadoDeLaUbicacion } from "./circulo-compartir";
import { puntoDemasiadoImpreciso } from "./margen-ubicacion";

/** Cuánto se espera un punto mejor antes de pedir que elija el distrito: el GPS suele afinar en segundos. */
export const ESPERA_PUNTO_MS = 10_000;

export type RespuestaDelGps =
  | { sinDistrito: "denegada" | "error" | "fuera" | "imprecisa" }
  | { distrito: string }
  | null;

/**
 * El distrito que se puede proponer sin haber preguntado nada: solo con una lectura de ahora, que existe si
 * el permiso ya estaba dado (ADR-169). `null` si no hay, si cae fuera de la cobertura o si el punto es
 * demasiado impreciso (ADR-175).
 */
export const distritoPropuesto = (
  zona: { distrito: string | null } | null,
  sinLecturaDesde: number | null,
  precisionM: number | null = null,
): string | null =>
  sinLecturaDesde === null && !puntoDemasiadoImpreciso(precisionM) ? (zona?.distrito ?? null) : null;

/** El botón queda apagado mientras se espera. Si a media espera se retira el permiso, se puede volver a tocar. */
export const esperandoAlGps = (quiereGps: boolean, estado: EstadoDeLaUbicacion): boolean =>
  quiereGps && estado !== "inactiva";

/**
 * En qué quedó «Usar mi ubicación». null mientras se espera; cualquier otra respuesta cierra el pedido,
 * para que una lectura posterior no cambie el distrito (V2-117).
 */
export function respuestaDelGps(
  estado: EstadoDeLaUbicacion,
  zona: { distrito: string | null } | null,
  sinLecturaDesde: number | null,
  precisionM: number | null = null,
  sinEsperarMas = false,
): RespuestaDelGps {
  if (estado === "denegada") return { sinDistrito: estado };
  // Con un punto así no se toma ningún distrito: se espera uno mejor hasta el tope, aunque entremedio
  // falle una lectura, que es normal mientras el GPS afina.
  if (zona && puntoDemasiadoImpreciso(precisionM)) return sinEsperarMas ? { sinDistrito: "imprecisa" } : null;
  if (estado === "error") return { sinDistrito: estado };
  // Con el GPS fallando, el punto guardado es el último conocido: se espera una lectura.
  if (!zona || sinLecturaDesde !== null) return null;
  return zona.distrito ? { distrito: zona.distrito } : { sinDistrito: "fuera" };
}
