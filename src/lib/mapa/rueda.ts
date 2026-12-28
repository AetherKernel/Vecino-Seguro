/** Cuánto acerca el mapa cada golpe de la rueda del ratón. MapLibre trae 1/450: cuarenta golpes de Lima a una calle; así, dieciséis. */
export const VELOCIDAD_RATON = 1 / 150;
/** La de MapLibre. */
export const VELOCIDAD_NORMAL = 1 / 450;

/**
 * MapLibre toma por rueda también un gesto rápido de dos dedos, así que subir su velocidad a secas aceleraría el
 * panel táctil. El navegador sí los distingue: un golpe de rueda vale siempre 120 en `wheelDeltaY`, y un panel da
 * cualquier número. Con `ctrlKey` es un pellizco. Si no se sabe, se queda la velocidad de siempre.
 */
export function velocidadDeRueda(e: Pick<WheelEvent, "ctrlKey" | "deltaX" | "deltaY"> & { wheelDeltaY?: number }): number {
  const golpes = e.wheelDeltaY ?? 0;
  const esRaton = !e.ctrlKey && e.deltaX === 0 && golpes !== 0 && golpes % 120 === 0;
  return esRaton ? VELOCIDAD_RATON : VELOCIDAD_NORMAL;
}
