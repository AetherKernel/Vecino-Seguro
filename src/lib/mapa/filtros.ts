import type { IdCategoria, Reporte } from "@/lib/tipos";

/**
 * Filtro de fechas del mapa (ADR-043). «Siempre» muestra todo lo que la red todavía conserva: la
 * historia reciente de la zona es parte del valor. El primero dice «24 h» y no «Hoy» porque incluye
 * avisos de ayer (V2-055).
 */
export const RANGOS_FECHA = [
  { id: "24h", etiqueta: "24 h", nombre: "Últimas 24 horas", ms: 24 * 3_600_000 },
  { id: "7d", etiqueta: "7 días", nombre: "Últimos 7 días", ms: 7 * 24 * 3_600_000 },
  { id: "30d", etiqueta: "30 días", nombre: "Últimos 30 días", ms: 30 * 24 * 3_600_000 },
  { id: "todo", etiqueta: "Siempre", nombre: "Desde siempre", ms: null },
] as const;

export type IdRango = (typeof RANGOS_FECHA)[number]["id"];

/** Los avisos del periodo elegido. Los números de los filtros por tipo se cuentan sobre estos. */
export function avisosDelPeriodo<T extends Pick<Reporte, "creadoEn">>(
  avisos: readonly T[],
  rango: IdRango,
  ahora: number,
): readonly T[] {
  const ms = RANGOS_FECHA.find((r) => r.id === rango)?.ms ?? null;
  return ms === null ? avisos : avisos.filter((a) => a.creadoEn >= ahora - ms);
}

export function contarPorCategoria(
  avisos: readonly Pick<Reporte, "categoria">[],
): Record<IdCategoria, number> {
  const total: Record<IdCategoria, number> = {
    actividad_sospechosa: 0,
    infraestructura: 0,
    sismo_sentido: 0,
  };
  for (const a of avisos) total[a.categoria] += 1;
  return total;
}

/** Avisos que la lista muestra de una vez: con cientos, los sismos quedaban a 60 pantallas (V2-056). */
export const AVISOS_POR_PARTE = 10;
