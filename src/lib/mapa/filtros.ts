import { LIMITES_API, type CompletaDesdePorCategoria } from "@/lib/api/contrato";
import type { IdCategoria, Reporte } from "@/lib/tipos";

const HORA_MS = 3_600_000;

/**
 * Filtro de fechas del mapa (ADR-043). «24 h» y no «Hoy»: son las últimas 24 horas, así que de
 * madrugada incluye avisos de ayer. «Siempre» muestra todo lo que la red todavía conserva: la
 * historia reciente de la zona es parte del valor.
 */
export const RANGOS_FECHA = [
  { id: "24h", etiqueta: "24 h", nombre: "Últimas 24 horas", ms: 24 * HORA_MS },
  { id: "7d", etiqueta: "7 días", nombre: "Últimos 7 días", ms: 7 * 24 * HORA_MS },
  { id: "30d", etiqueta: "30 días", nombre: "Últimos 30 días", ms: 30 * 24 * HORA_MS },
  { id: "todo", etiqueta: "Siempre", nombre: undefined, ms: null },
] as const;

/** Las fechas que se ofrecen. El servidor entrega los últimos 30 días: ahí «Siempre» prometería lo que no hay (ADR-167). */
export const rangosDeFecha = (conServidor: boolean): readonly RangoDeFecha[] =>
  conServidor
    ? RANGOS_FECHA.flatMap((r): RangoDeFecha[] =>
        r.id === "30d" ? [] : r.id === "todo" ? [{ ...r, etiqueta: "30 días", nombre: "Últimos 30 días" }] : [r],
      )
    : RANGOS_FECHA;

export type IdRango = (typeof RANGOS_FECHA)[number]["id"];

export interface RangoDeFecha {
  id: IdRango;
  etiqueta: string;
  nombre: string | undefined;
  /** `null`: todo lo que se recibió. */
  ms: number | null;
}

/**
 * Lo que se dice cuando la lista no trae todos los avisos del periodo elegido (ADR-170). `null` si no falta
 * ninguno o no se sabe. El día de corte entra entero en la frase: de ese día puede faltar una parte.
 */
export function textoListaIncompleta(
  completaDesde: number | null | undefined,
  rango: IdRango,
  ahora: number,
): string | null {
  if (typeof completaDesde !== "number") return null;
  // «Siempre» y los «30 días» con servidor no recortan por fecha: el periodo es lo que la API entrega.
  const ms = RANGOS_FECHA.find((r) => r.id === rango)?.ms ?? LIMITES_API.ventanaListadoMaxMs;
  if (completaDesde <= ahora - ms) return null;
  const dia = new Intl.DateTimeFormat("es-PE", { day: "numeric", month: "long" });
  if (dia.format(completaDesde) !== dia.format(ahora)) {
    return `Hay muchos avisos. Pueden faltar algunos del ${dia.format(completaDesde)} y anteriores.`;
  }
  const hora = new Intl.DateTimeFormat("es-PE", { hour: "2-digit", minute: "2-digit", hour12: false });
  return `Hay muchos avisos. Pueden faltar algunos de antes de las ${hora.format(completaDesde)} de hoy.`;
}

/**
 * Desde cuándo está completo lo que se está mirando (ADR-170): con una categoría elegida, lo de esa, y `null` si no
 * se recortó. Sin el dato por categoría (un servidor anterior), vale el de toda la lista.
 */
export function completaDesdeDe(
  categoria: IdCategoria | null,
  completaDesde: number | null | undefined,
  porCategoria: CompletaDesdePorCategoria | undefined,
): number | null | undefined {
  if (categoria === null || porCategoria === undefined) return completaDesde;
  return porCategoria[categoria] ?? null;
}

type Filtrable = Pick<Reporte, "categoria" | "creadoEn">;

export interface AvisosFiltrados<R> {
  /** Lo que muestran la lista y el mapa. */
  visibles: R[];
  /** Cuántos mostraría cada filtro con el periodo elegido (V2-055). */
  totales: Record<IdCategoria | "todo", number>;
}

/**
 * Las categorías que tienen filtro. `sismo_sentido` ya no se reporta a mano (ADR-042): solo sale si queda alguno
 * en el periodo. Mientras la lista no llega se conserva el elegido, porque un 0 todavía no dice nada.
 */
export function conFiltro(
  id: IdCategoria,
  totales: AvisosFiltrados<unknown>["totales"],
  { elegido, listaLeida }: { elegido: IdCategoria | null; listaLeida: boolean },
): boolean {
  return id !== "sismo_sentido" || totales[id] > 0 || (!listaLeida && elegido === id);
}

/** Los avisos de un periodo y una categoría, y los números de los filtros, que salen de los mismos avisos. */
export function filtrarAvisos<R extends Filtrable>(
  reportes: readonly R[],
  { categoria, rango }: { categoria: IdCategoria | null; rango: IdRango },
  ahora: number,
): AvisosFiltrados<R> {
  const ms = RANGOS_FECHA.find((r) => r.id === rango)?.ms ?? null;
  const delPeriodo = ms === null ? [...reportes] : reportes.filter((r) => r.creadoEn >= ahora - ms);
  const totales = {
    todo: delPeriodo.length,
    actividad_sospechosa: 0,
    infraestructura: 0,
    sismo_sentido: 0,
  };
  for (const r of delPeriodo) totales[r.categoria] += 1;
  return {
    visibles: categoria === null ? delPeriodo : delPeriodo.filter((r) => r.categoria === categoria),
    totales,
  };
}
