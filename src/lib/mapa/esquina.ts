import type { Coordenada, Reporte } from "@/lib/tipos";

/**
 * Los avisos de una misma manzana comparten la coordenada guardada (ADR-115): acercar el mapa no los distingue. Al
 * tocar su grupo sale una lista corta con ellos (ADR-151).
 */

/** Dos avisos con la misma clave están, para la app, en el mismo sitio. */
export const claveDeEsquina = ({ lat, lng }: Coordenada): string => `${lat},${lng}`;

/** La esquina de todos los avisos `ids`, o `null` si son de más de una, si es uno solo o si falta alguno. */
export function esquinaComun(reportes: readonly Reporte[], ids: readonly string[]): string | null {
  if (ids.length < 2) return null;
  const buscados = new Set(ids);
  const claves = reportes.filter((r) => buscados.has(r.id)).map((r) => claveDeEsquina(r.coordenada));
  const primera = claves[0];
  return primera !== undefined && claves.length === buscados.size && claves.every((c) => c === primera)
    ? primera
    : null;
}

/** Los avisos de esa esquina, del más reciente al más antiguo. */
export function avisosDeEsquina(reportes: readonly Reporte[], clave: string | null): Reporte[] {
  if (clave === null) return [];
  return reportes.filter((r) => claveDeEsquina(r.coordenada) === clave).sort((a, b) => b.creadoEn - a.creadoEn);
}

export const textoDeCuantos = (cuantos: number): string => (cuantos === 1 ? "1 aviso" : `${cuantos} avisos`);
export const textoDeEsquina = (cuantos: number): string => `${textoDeCuantos(cuantos)} en esta esquina`;
