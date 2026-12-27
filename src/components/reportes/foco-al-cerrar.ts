/**
 * A dónde va el foco al cerrar la hoja de detalle, en el formato de `finalFocus` de Base UI.
 *
 * - El que la abrió sigue en la página: vuelve a él.
 * - No hubo (se abrió con un enlace o tocando el mapa) o ya no está (se borró ese reporte): al
 *   contenido, para no quedar en `body`. Se enfoca aquí porque Base UI, ante un elemento con `tabIndex={-1}`, enfocaría el primer botón de dentro.
 */
export function focoAlCerrar(
  origen: HTMLElement | null,
  contenido: HTMLElement | null,
): HTMLElement | boolean {
  if (origen?.isConnected) return origen;
  if (!contenido) return true;
  // Después de que la hoja termine de quitarse: antes, el contenido aún está bloqueado por ella.
  queueMicrotask(() => contenido.focus({ preventScroll: true }));
  return false;
}
