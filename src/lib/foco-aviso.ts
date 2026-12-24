/**
 * Lleva la vista y el foco a un aviso que aparece fuera de la pantalla. Recibe el documento: se prueba
 * sin navegador.
 */

type Documento = Pick<Document, "activeElement" | "body" | "getElementById">;
type Nodo = Pick<HTMLElement, "focus" | "scrollIntoView">;

const contenido = (doc: Documento) => doc.getElementById("contenido");

/**
 * Nadie está usando otro control. `BotonConfirmar` deja el foco en el contenido de la página: si ya no
 * está ahí, la persona siguió con otra cosa y no se le quita de las manos.
 */
export const focoLibre = (doc: Documento): boolean =>
  doc.activeElement === null ||
  doc.activeElement === doc.body ||
  doc.activeElement === contenido(doc);

/** Sin animación, para todos: el salto es inmediato también con movimiento reducido. */
export function llevarAlAviso(nodo: Nodo): void {
  nodo.scrollIntoView({ block: "start", behavior: "auto" });
  nodo.focus({ preventScroll: true });
}

/** El aviso se quita solo: el foco vuelve al contenido y la pantalla no se mueve. */
export function soltarFoco(nodo: Nodo, doc: Documento): void {
  if (doc.activeElement === (nodo as unknown)) contenido(doc)?.focus({ preventScroll: true });
}
