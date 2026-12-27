/**
 * Qué fila de la lista se estaba leyendo, para volver a ella al girar el teléfono (V2-104): de pie la lista va
 * debajo del mapa y echado, a su lado, así que los px que se habían bajado ya no dicen lo mismo.
 */
export interface Ancla {
  id: string;
  /** Dónde empezaba, en px desde arriba de la pantalla. */
  top: number;
}

/** La primera fila que se ve; `null` si la persona no había bajado. */
export function anclaDeLista(
  filas: Iterable<{ id: string; top: number; bottom: number }>,
  bajado: number,
): Ancla | null {
  if (bajado <= 0) return null;
  for (const { id, top, bottom } of filas) if (bottom > 0) return { id, top };
  return null;
}

/** Cuánto hay que bajar para verla donde estaba; en una pantalla más baja, no más allá del primer tercio. */
export function cuantoBajar(topAhora: number, ancla: Ancla, altoPantalla: number): number {
  return topAhora - Math.min(ancla.top, altoPantalla / 3);
}
