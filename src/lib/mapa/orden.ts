import { distanciaMetros } from "@/lib/geo";
import type { Coordenada, Reporte } from "@/lib/tipos";
import { MARGEN_AMPLIO_M } from "./encuadre";

/** Desde dónde se ordena la lista del Mapa: la persona, o el distrito que eligió (ADR-146). */
export type Referencia =
  | { de: "ti"; punto: Coordenada; margenAmplio: boolean }
  | { de: "distrito"; nombre: string };

export function desdeTi(punto: Coordenada, margenM: number | null): Referencia {
  return { de: "ti", punto, margenAmplio: margenM !== null && margenM > MARGEN_AMPLIO_M };
}

export type OrdenLista = "cerca" | "recientes";

export interface AvisoOrdenado<R> {
  reporte: R;
  /** Solo con la ubicación de la persona y sin margen amplio: si puede fallar por 5 km, «600 m» sería falso. */
  distancia: string | undefined;
}

/** Redondeado a 100 m: «600 m», «1,2 km». */
export function enCientos(metros: number): string {
  const cientos = Math.max(1, Math.round(metros / 100));
  return cientos < 10 ? `${cientos * 100} m` : `${String(cientos / 10).replace(".", ",")} km`;
}

/**
 * La distancia como se puede afirmar: los avisos se guardan con unos 110 m de margen, así que se redondea a
 * 100 m y se dice «a unos». Se calcula en el teléfono.
 */
export const distanciaAproximada = (metros: number): string => `a unos ${enCientos(metros)}`;

/**
 * Con la ubicación, del más cercano al más lejano; con un distrito, primero los suyos. En los empates, y sin
 * referencia, queda el orden que traen: del más reciente al más antiguo.
 */
export function ordenarAvisos<R extends Pick<Reporte, "coordenada" | "zonaNombre">>(
  avisos: readonly R[],
  referencia: Referencia | null,
): AvisoOrdenado<R>[] {
  if (!referencia) return avisos.map((reporte) => ({ reporte, distancia: undefined }));
  if (referencia.de === "distrito") {
    // Por el nombre que se lee en la tarjeta: quien publica pudo corregir el distrito.
    const suyo = (r: R) => r.zonaNombre.replace(/^Cerca de /, "") === referencia.nombre;
    return [...avisos.filter(suyo), ...avisos.filter((r) => !suyo(r))].map((reporte) => ({
      reporte,
      distancia: undefined,
    }));
  }
  return avisos
    .map((reporte) => ({ reporte, metros: distanciaMetros(referencia.punto, reporte.coordenada) }))
    .sort((a, b) => a.metros - b.metros)
    .map(({ reporte, metros }) => ({
      reporte,
      distancia: referencia.margenAmplio ? undefined : distanciaAproximada(metros),
    }));
}

/** Cambia cuando la lista se ordena de otra manera. */
export function claveDeOrden(referencia: Referencia | null): string {
  if (!referencia) return "recientes";
  return referencia.de === "ti" ? `ti:${referencia.punto.lat},${referencia.punto.lng},${referencia.margenAmplio}` : referencia.nombre;
}

/** Lo que dice el título de la lista sobre su orden. */
export const textoDeOrden = (referencia: Referencia, ultimaConocida = false): string =>
  referencia.de === "ti"
    ? ultimaConocida
      ? "más cerca de tu última ubicación primero"
      : "más cerca de ti primero"
    : `primero ${referencia.nombre}`;
