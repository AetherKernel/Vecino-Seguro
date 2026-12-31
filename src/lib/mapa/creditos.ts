/** Cuándo se pliegan los créditos del mapa, cuánto ocupan y dónde va el botón «i» (ADR-174). */

/** Los segundos que se ven completos al abrir el Mapa. Es la condición para poder plegarlos: no se acorta por estética. */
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

/** En px desde la izquierda y desde abajo del mapa. */
export interface LugarDeLaI {
  x: number;
  abajo: number;
}

/**
 * La «i» va en la esquina de abajo a la izquierda. Si ahí hay un familiar, se corre hacia la derecha hasta el primer
 * hueco; si no queda ninguno antes del botón de ubicación, prueba un renglón más arriba. `familiares`: dónde cae
 * cada uno, en px desde la esquina de arriba.
 */
export function lugarDeLaI(
  familiares: readonly { x: number; y: number }[],
  { ancho, alto }: { ancho: number; alto: number },
): LugarDeLaI {
  const medio = LADO_PX / 2;
  for (const abajo of [0, LADO_PX]) {
    const centro = alto - abajo - medio;
    const estorban = familiares.filter((p) => Math.abs(p.y - centro) < LADO_PX).sort((a, b) => a.x - b.x);
    let x = 0;
    for (const p of estorban) if (p.x + medio > x && p.x - medio < x + LADO_PX) x = Math.ceil(p.x + medio);
    if (x + LADO_PX <= ancho - BOTON_UBICACION_PX) return { x, abajo };
  }
  return { x: 0, abajo: 0 };
}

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
