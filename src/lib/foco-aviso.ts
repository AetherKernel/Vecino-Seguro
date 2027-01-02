/**
 * Lleva la vista y el foco a lo que respondió a un toque y quedó fuera de la pantalla. Recibe el
 * documento: se prueba sin navegador.
 */

/** Un corte tarda hasta 10 s en darse por fallido. Pasado esto, ya no es respuesta a lo que se tocó. */
const TOQUE_RECIENTE_MS = 15_000;

export const fueUnToque = (tocadoEn: number | null, ahora: number): boolean =>
  tocadoEn !== null && ahora - tocadoEn <= TOQUE_RECIENTE_MS;

/** Donde el código deja el foco cuando el botón tocado desaparece. */
export const ID_MI_CIRCULO = "mi-circulo";

type Documento = Pick<Document, "activeElement" | "body" | "getElementById">;
type Nodo = Pick<HTMLElement, "focus" | "scrollIntoView">;

const contenido = (doc: Documento) => doc.getElementById("contenido");

/**
 * Nadie está usando otro control: el foco sigue donde lo dejó el código. Si no, la persona siguió con
 * otra cosa y no se le quita de las manos.
 */
export const focoLibre = (doc: Documento): boolean =>
  doc.activeElement === null ||
  doc.activeElement === doc.body ||
  doc.activeElement === contenido(doc) ||
  doc.activeElement === doc.getElementById(ID_MI_CIRCULO);

/**
 * Se llama al tocar. Lo que devuelve dice, cuando llega la respuesta, si la página sigue donde estaba: si la persona
 * ya deslizó, se fue de ahí y no se la mueve. Hay que preguntarlo antes de pintar la respuesta.
 */
export function dondeEstaba(ventana: Pick<Window, "scrollY"> = window): () => boolean {
  const alTocar = ventana.scrollY;
  return () => Math.abs(ventana.scrollY - alTocar) < 2;
}

/** Sin animación, para todos: el salto es inmediato también con movimiento reducido. */
export function llevarA(nodo: Nodo, mover = true): void {
  if (mover) nodo.scrollIntoView({ block: "start", behavior: "auto" });
  nodo.focus({ preventScroll: true });
}

/**
 * Falló lo que pidió un botón, que se apagó mientras esperaba y soltó el foco. Se ve el aviso, que manda si no
 * caben los dos, y el foco vuelve al botón. La barra de abajo la descuenta `scroll-padding-bottom`.
 */
export function mostrarFallo(
  aviso: Nodo & Pick<HTMLElement, "getBoundingClientRect">,
  boton: Nodo,
  doc: Documento,
  mover = true,
): void {
  if (mover) {
    for (const nodo of [boton, aviso]) nodo.scrollIntoView({ block: "nearest", behavior: "auto" });
    // Más alto que lo que queda libre (letra al 200 %): se ve desde el comienzo, no desde el final.
    if (aviso.getBoundingClientRect().top < 0) aviso.scrollIntoView({ block: "start", behavior: "auto" });
  }
  if (focoLibre(doc)) boton.focus({ preventScroll: true });
}

/** El aviso se quita solo: el foco vuelve al contenido y la pantalla no se mueve. */
export function soltarFoco(nodo: Nodo, doc: Documento): void {
  if (doc.activeElement === (nodo as unknown)) contenido(doc)?.focus({ preventScroll: true });
}
