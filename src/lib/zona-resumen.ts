import { obtenerCategoria } from "./categorias";
import { tiempoRelativo } from "./formato";
import type { IdCategoria, Reporte } from "./tipos";
import { describirZona } from "./zonas";

/**
 * Resumen de los avisos de un distrito en los últimos 7 días, para la portada.
 *
 * Reglas (las fija el criterio de producto, no el diseño):
 *  - Contar, no calificar: nunca "zona peligrosa" ni "zona segura".
 *  - Los avisos de demostración (`esSemilla`) no se cuentan jamás.
 *  - Confirmaciones solo con 3 o más avisos; tendencia solo con 5 o más en cada semana.
 *  - Con menos de 3 avisos no se dice la hora exacta: solo "hace X".
 *  - El distrito es el de referencia más cercano, no la cuadra.
 *  - Con la lista recortada (`completaDesde`, ADR-170) no se compara ni se afirma que no haya avisos.
 *
 * Función pura: recibe `ahora` y no toca React ni `window`.
 */

const DIA_MS = 86_400_000;
export const VENTANA_MS = 7 * DIA_MS;

export const MIN_AVISOS_PARA_DESGLOSE = 3;
export const MIN_AVISOS_POR_SEMANA_PARA_TENDENCIA = 5;

export type Tendencia = "mas" | "igual" | "menos";

export interface ResumenZona {
  distrito: string;
  /** Avisos de los últimos 7 días. */
  total: number;
  /** Avisos de los 7 días anteriores a esos. */
  semanaAnterior: number;
  porCategoria: { categoria: IdCategoria; cantidad: number }[];
  masReciente: { categoria: IdCategoria; creadoEn: number } | null;
  /** Avisos con confirmación de otros vecinos; solo con 3 o más avisos. */
  confirmados: number | null;
  /** Solo con 5 o más avisos en cada una de las dos semanas, y las dos enteras en la lista. */
  tendencia: Tendencia | null;
  /** La lista no trae todos los avisos de los últimos 7 días: `total` puede quedarse corto. */
  semanaIncompleta: boolean;
}

function distritoDe(reporte: Reporte): string | null {
  return describirZona(reporte.coordenada).distrito;
}

export function resumirZona(
  reportes: readonly Reporte[],
  distrito: string,
  ahora: number,
  completaDesde?: number | null,
): ResumenZona {
  const faltaAlgoDe = (ms: number) => typeof completaDesde === "number" && completaDesde > ahora - ms;
  const delDistrito = reportes.filter((r) => !r.esSemilla && distritoDe(r) === distrito);
  const estaSemana = delDistrito.filter((r) => ahora - r.creadoEn < VENTANA_MS && r.creadoEn <= ahora);
  const anterior = delDistrito.filter(
    (r) => ahora - r.creadoEn >= VENTANA_MS && ahora - r.creadoEn < 2 * VENTANA_MS,
  );

  const cuenta = new Map<IdCategoria, number>();
  for (const r of estaSemana) cuenta.set(r.categoria, (cuenta.get(r.categoria) ?? 0) + 1);
  const porCategoria = [...cuenta.entries()]
    .map(([categoria, cantidad]) => ({ categoria, cantidad }))
    .sort((a, b) => b.cantidad - a.cantidad);

  const masRecienteReporte = [...estaSemana].sort((a, b) => b.creadoEn - a.creadoEn)[0];

  let tendencia: Tendencia | null = null;
  if (
    !faltaAlgoDe(2 * VENTANA_MS) &&
    estaSemana.length >= MIN_AVISOS_POR_SEMANA_PARA_TENDENCIA &&
    anterior.length >= MIN_AVISOS_POR_SEMANA_PARA_TENDENCIA
  ) {
    const razon = estaSemana.length / anterior.length;
    tendencia = razon >= 1.25 ? "mas" : razon <= 0.8 ? "menos" : "igual";
  }

  return {
    distrito,
    total: estaSemana.length,
    semanaAnterior: anterior.length,
    porCategoria,
    masReciente: masRecienteReporte
      ? { categoria: masRecienteReporte.categoria, creadoEn: masRecienteReporte.creadoEn }
      : null,
    confirmados:
      estaSemana.length >= MIN_AVISOS_PARA_DESGLOSE
        ? estaSemana.filter((r) => r.corroboraciones > 0).length
        : null,
    tendencia,
    semanaIncompleta: faltaAlgoDe(VENTANA_MS),
  };
}

const plural = (n: number, uno: string, varios: string) => (n === 1 ? uno : varios);
const nombreEnMinuscula = (id: IdCategoria) => obtenerCategoria(id).nombre.toLowerCase();

/** Frases listas para mostrar, de la más importante a la menos. Sin números en rojo ni juicios. */
export function frasesDelResumen(resumen: ResumenZona, ahora: number): string[] {
  const frases = frasesDeLoRecibido(resumen, ahora);
  if (!resumen.semanaIncompleta) return frases;
  const salvedad = "Hay muchos avisos en la ciudad: puede que falten algunos de esta semana.";
  return resumen.total === 0 ? [salvedad] : [...frases, salvedad];
}

function frasesDeLoRecibido(resumen: ResumenZona, ahora: number): string[] {
  if (resumen.total === 0) {
    return [`Aún no hay avisos en ${resumen.distrito} esta semana.`];
  }

  const frases: string[] = [];
  const cuando = resumen.masReciente ? tiempoRelativo(resumen.masReciente.creadoEn, ahora) : "";

  if (resumen.total < MIN_AVISOS_PARA_DESGLOSE) {
    frases.push(
      `Hay ${resumen.total.toString()} ${plural(resumen.total, "aviso", "avisos")} esta semana.` +
        (resumen.masReciente
          ? ` El más reciente: ${nombreEnMinuscula(resumen.masReciente.categoria)}, ${cuando}.`
          : ""),
    );
    return frases;
  }

  const desglose = resumen.porCategoria
    .map((c) => `${c.cantidad.toString()} ${nombreEnMinuscula(c.categoria)}`)
    .join(", ");
  frases.push(`${resumen.total.toString()} avisos esta semana: ${desglose}.`);
  if (resumen.masReciente) {
    frases.push(`El más reciente: ${nombreEnMinuscula(resumen.masReciente.categoria)}, ${cuando}.`);
  }
  if (resumen.confirmados !== null && resumen.confirmados > 0) {
    frases.push(`Otros vecinos confirmaron ${resumen.confirmados.toString()} de ellos.`);
  }
  if (resumen.tendencia) {
    const comparacion = `(${resumen.total.toString()} frente a ${resumen.semanaAnterior.toString()})`;
    frases.push(
      resumen.tendencia === "igual"
        ? `Esta semana hubo casi los mismos avisos que la anterior ${comparacion}.`
        : `Esta semana hubo ${resumen.tendencia === "mas" ? "más" : "menos"} avisos que la anterior ${comparacion}.`,
    );
  }
  return frases;
}
