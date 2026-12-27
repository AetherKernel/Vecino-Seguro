/**
 * Leer varios avisos seguidos sin volver a la lista: «Anterior», «Siguiente» y las flechas del teclado (ADR-151).
 * Se recorre lo que la lista muestra, en su mismo orden.
 */

export interface Recorrido {
  anterior: string | null;
  siguiente: string | null;
  /** «3 de 56». */
  lugar: string;
}

/** `null` si el aviso abierto no está en la lista (un filtro lo escondió, dejó de llegar) o es el único. */
export function recorridoDesde(ids: readonly string[], abierto: string | null): Recorrido | null {
  const i = abierto === null ? -1 : ids.indexOf(abierto);
  if (i < 0 || ids.length < 2) return null;
  return {
    anterior: ids[i - 1] ?? null,
    siguiente: ids[i + 1] ?? null,
    lugar: `${i + 1} de ${ids.length}`,
  };
}

/** Con el foco aquí las flechas ya hacen otra cosa: mover el mapa, el cursor del texto o la opción elegida. */
export const USAN_LAS_FLECHAS =
  'input, textarea, select, [contenteditable="true"], [role="radiogroup"], canvas, .leaflet-container';

type Tecla = Pick<KeyboardEvent, "key" | "altKey" | "ctrlKey" | "metaKey" | "shiftKey" | "defaultPrevented">;

/** Hacia dónde lleva la tecla. Con Alt es el «Atrás» del navegador: no se toca. */
export function pasoDeTecla(e: Tecla): "anterior" | "siguiente" | null {
  if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return null;
  return e.key === "ArrowLeft" ? "anterior" : e.key === "ArrowRight" ? "siguiente" : null;
}
