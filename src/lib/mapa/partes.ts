/** Cuántos avisos y sismos se muestran de entrada, y cuántos suma cada «Ver más» (V2-056). */
export const AVISOS_POR_PARTE = 10;
/** Cada sismo ocupa como tres avisos. */
export const SISMOS_POR_PARTE = 5;

/** Qué dice el botón que muestra la parte siguiente; `null` si ya está todo a la vista. */
export function textoVerMas(total: number, tope: number, porParte: number): string | null {
  const quedan = total - tope;
  if (quedan <= 0) return null;
  return quedan <= porParte ? `Ver ${quedan} más` : `Ver ${porParte} más (quedan ${quedan})`;
}

/** Hasta dónde mostrar para que se vea la fila `indice`, en partes enteras. Nunca menos de lo que ya se ve. */
export function topeConFila(tope: number, indice: number, porParte: number): number {
  return Math.max(tope, Math.ceil((indice + 1) / porParte) * porParte);
}
