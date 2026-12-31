/** Cuándo se pliegan los créditos del mapa, cuánto ocupan y dónde va el botón «i» (ADR-174). */

/** Los segundos que se ven completos al abrir el Mapa, contados solo mientras se leen enteros. Es la condición para poder plegarlos: no se acorta por estética. */
export const CREDITOS_A_LA_VISTA_MS = 5_000;

/**
 * - `al-abrir`: completos, con el tiempo corriendo.
 * - `esperan`: les tocaba plegarse, pero el foco está dentro.
 * - `pedidos`: los abrió la persona; el tiempo no los cierra.
 */
export type EstadoCreditos = "al-abrir" | "esperan" | "pedidos" | "plegados";

/** `mapa`: la persona lo movió, lo acercó o lo tocó. */
export type HechoCreditos = "tiempo" | "mapa" | "boton" | "sale-el-foco";

export function pasarCreditos(estado: EstadoCreditos, hecho: HechoCreditos, focoDentro = false): EstadoCreditos {
  if (hecho === "boton") return estado === "plegados" ? "pedidos" : "plegados";
  if (estado === "plegados") return estado;
  if (hecho === "sale-el-foco") return estado === "esperan" ? "plegados" : estado;
  if (hecho === "tiempo" && estado !== "al-abrir") return estado;
  if (!focoDentro) return "plegados";
  return estado === "al-abrir" ? "esperan" : estado;
}

/** El lado del botón «i» y el del área de toque de un familiar. */
const LADO_PX = 44;
/** A la derecha queda el botón redondo de ubicación: 12 px de margen, 44 del botón y 8 de hueco. */
const BOTON_UBICACION_PX = 64;

/** En px: `x` desde la izquierda; `fila`, lo que sube por la gente que tiene debajo. */
export interface LugarDeLaI {
  x: number;
  fila: number;
}

/** Lo que ocupa una pastilla del Mapa, en px desde la izquierda y desde abajo. */
export interface Hueco {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

/**
 * La «i» va en la esquina de abajo a la izquierda. Si ahí hay un familiar o una pastilla, se corre hacia la derecha
 * hasta el primer hueco; si no queda ninguno antes del botón de ubicación, prueba un renglón más arriba.
 * `familiares`: dónde cae cada uno, en px desde la esquina de arriba. `sube`: lo que tapa la barra de la app.
 */
export function lugarDeLaI(
  familiares: readonly { x: number; y: number }[],
  { ancho, alto }: { ancho: number; alto: number },
  sube = 0,
  pastillas: readonly Hueco[] = [],
): LugarDeLaI {
  const medio = LADO_PX / 2;
  const ocupado = [
    ...familiares.map((p) => ({ x0: p.x - medio, x1: p.x + medio, y0: alto - p.y - medio, y1: alto - p.y + medio })),
    ...pastillas,
  ].sort((a, b) => a.x0 - b.x0);
  for (const fila of [0, LADO_PX]) {
    const y = sube + fila;
    let x = 0;
    for (const o of ocupado) {
      if (o.y0 < y + LADO_PX && o.y1 > y && o.x1 > x && o.x0 < x + LADO_PX) x = Math.ceil(o.x1);
    }
    if (x + LADO_PX <= ancho - BOTON_UBICACION_PX) return { x, fila };
  }
  return { x: 0, fila: 0 };
}

/** Los créditos completos, en dos renglones. */
export const ALTO_ABIERTOS_PX = 2 * LADO_PX;

/** En px de la pantalla. */
export interface PantallaDelMapa {
  arriba: number;
  abajo: number;
  /** El alto de los filtros, que van sobre el mapa. */
  filtros: number;
  /** Dónde empieza lo que tapa por abajo: el botón «Reportar», la barra o el final de la pantalla. */
  tope: number;
}

/**
 * Cuánto hay que subir algo de `alto` px, pegado abajo del mapa, para que la barra de la app no lo tape, y si así se
 * ve entero. Si no cabe entre los filtros y la barra no se sube: el mapa casi no está en la pantalla.
 */
export function sobreLaBarra(p: PantallaDelMapa, alto: number): { sube: number; entero: boolean } {
  const sube = Math.max(0, Math.ceil(p.abajo - p.tope));
  const entero = p.abajo - sube - alto >= Math.max(0, p.arriba + p.filtros);
  return { sube: entero ? sube : 0, entero };
}

/** Un mapa tan bajo que los filtros no dejan sitio para los créditos enteros en ninguna posición de la página. */
export const nuncaCaben = (p: PantallaDelMapa) => p.abajo - p.arriba - p.filtros < ALTO_ABIERTOS_PX;

/** Con menos ancho que esto, los créditos completos van en dos renglones. */
const ANCHO_DE_UN_RENGLON_PX = 360;

/**
 * Cuánto tapan ahora los créditos, en px desde abajo. Plegados, nada: la «i» solo ocupa una esquina. Antes de que
 * se dibujen, lo que van a ocupar, porque abren completos.
 */
export function altoDeCreditos(caja: HTMLElement): number {
  const creditos = caja.querySelector<HTMLElement>("[data-creditos]");
  if (!creditos) return caja.clientWidth < ANCHO_DE_UN_RENGLON_PX ? 2 * LADO_PX : LADO_PX;
  return creditos.dataset.creditos === "plegados" ? 0 : creditos.offsetHeight;
}
