/**
 * Un toque de más no activa nada (V2-094, V2-100). Al abrir un aviso, la ficha aparece bajo el dedo: el segundo
 * toque de un toque doble caía en el 116, en «Reportar este aviso» o en «Yo también lo vi».
 */
export interface Toque {
  /** Cuándo fue, en ms. */
  t: number;
  x: number;
  y: number;
}

/** Lo que tarda como mucho un toque doble: el máximo que usa Windows por defecto. */
export const ESPERA_TOQUE_MS = 500;
/** Cuánto se mueve el dedo entre un toque y el siguiente, en px. */
export const RADIO_TOQUE = 24;

/** Si `nuevo` es la repetición de `previo`: casi enseguida y casi en el mismo sitio. */
export function esElMismoToque(previo: Toque, nuevo: Toque): boolean {
  return nuevo.t - previo.t <= ESPERA_TOQUE_MS && Math.hypot(nuevo.x - previo.x, nuevo.y - previo.y) <= RADIO_TOQUE;
}
