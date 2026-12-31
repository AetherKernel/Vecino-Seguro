import { LIMITES_API } from "./api/contrato";
import type { Reporte } from "./tipos";

/**
 * Si «Tus reportes» se puede contar. `cargando` y `fallo`: la lista que hay, si hay alguna, no es la de quien
 * mira ahora, y un número sería mentira (V2-090, V2-092).
 */
export type EstadoMisReportes = "cargando" | "fallo" | "listo";

export function estadoDeMisReportes({
  quien,
  leidaPara,
  conError,
}: {
  /** La cuenta que mira. */
  quien: string | null;
  /** Para qué cuenta se leyó la lista que se ve; `null` si nunca llegó una. */
  leidaPara: string | null;
  conError: boolean;
}): EstadoMisReportes {
  if (quien !== null && quien === leidaPara) return "listo";
  return conError ? "fallo" : "cargando";
}

const DIAS_DE_LA_LISTA = LIMITES_API.ventanaListadoMaxMs / 86_400_000;

/**
 * De qué salen los números de Cuenta: con servidor, de la lista de los últimos días, y con la lista recortada
 * pueden faltar (ADR-170). `null` sin servidor: en el teléfono están todos.
 */
export function notaDeActividad(conServidor: boolean, completaDesde: number | null | undefined): string | null {
  if (!conServidor) return null;
  const periodo = `Solo cuenta tus avisos de los últimos ${DIAS_DE_LA_LISTA.toString()} días.`;
  return typeof completaDesde === "number"
    ? `${periodo} Hay muchos avisos en la red: puede que falten algunos tuyos.`
    : periodo;
}

/**
 * Una lista leída para otra cuenta, mientras llega la propia: los avisos son de la red y se siguen viendo, pero
 * «es mío» y «ya lo confirmé» eran de la otra persona.
 */
export const sinDuenio = (reportes: Reporte[]): Reporte[] =>
  reportes.map((r) => (r.esMio || r.corroboradoPorMi ? { ...r, esMio: false, corroboradoPorMi: false } : r));

/** Fotos de lo que esta persona publicó desde que abrió la app. El servidor no las devuelve (V2-091). */
export type FotosPropias = ReadonlyMap<string, { de: string; evidencia: NonNullable<Reporte["evidencia"]> }>;

/** Pone a cada aviso leído la foto que quedó en este teléfono, solo para quien la publicó. */
export function conFotosPropias(
  reportes: Reporte[],
  fotos: FotosPropias,
  quien: string | null,
): Reporte[] {
  if (fotos.size === 0) return reportes;
  return reportes.map((r) => {
    const foto = fotos.get(r.id);
    return foto && foto.de === quien ? { ...r, evidencia: foto.evidencia } : r;
  });
}
