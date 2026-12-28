/** Cuánto acerca el mapa cada golpe de la rueda del ratón. MapLibre trae 1/450: cuarenta golpes de Lima a una calle; así, dieciséis. */
export const VELOCIDAD_RATON = 1 / 150;
/** La de MapLibre. */
export const VELOCIDAD_NORMAL = 1 / 450;

/**
 * MapLibre toma por rueda también un gesto rápido de dos dedos, así que subir su velocidad a secas aceleraría el
 * panel táctil. El navegador sí los distingue: un golpe de rueda vale siempre 120 en `wheelDeltaY`, y un panel da
 * cualquier número. Con el zoom de la página divide esos 120 y corta los decimales: 133 al 90 %, 80 al 150 % (V2-145).
 * Con `ctrlKey` es un pellizco. Si no se sabe, se queda la velocidad de siempre.
 */
export function velocidadDeRueda(
  e: Pick<WheelEvent, "ctrlKey" | "deltaX" | "deltaY"> & { wheelDeltaY?: number },
  zoom = 1,
): number {
  const valor = Math.abs(e.wheelDeltaY ?? 0);
  if (e.ctrlKey || e.deltaX !== 0 || valor === 0) return VELOCIDAD_NORMAL;
  // El navegador guarda el zoom con precisión simple: al 80 % da 149 y no 150.
  const golpes = Math.max(1, Math.round((valor * zoom) / 120));
  const conZoom = Math.trunc((120 * golpes) / Math.fround(zoom));
  return valor % 120 === 0 || valor === conZoom ? VELOCIDAD_RATON : VELOCIDAD_NORMAL;
}

/** Los del menú del navegador. Con más zoom, un golpe vale tan poco que un panel táctil lo imitaría a menudo. */
const ZOOMS = [0.5, 2 / 3, 0.75, 0.8, 0.9, 1, 1.1, 1.25, 1.5];

/** El zoom de la página: lo que mide la ventana entre lo que la página cree que mide. 1 si no se parece a ninguno. */
export function zoomDePagina(anchoVentana: number, anchoPagina: number): number {
  const medido = anchoVentana / anchoPagina;
  return ZOOMS.find((z) => Math.abs(medido / z - 1) < 0.03) ?? 1;
}
