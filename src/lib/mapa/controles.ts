/** Con el mapa más angosto que esto, en rem, la fecha baja a una segunda fila (`@max-[14rem]` en `MapaReportes`). */
const ANCHO_DE_UNA_FILA = 14;

/**
 * Dónde van el zoom y la brújula:
 * - `columna`: apilados bajo la fila de filtros.
 * - `fila`: juntos, justo encima de «Mostrar mi ubicación», cuando la columna chocaría con ese botón: un teléfono
 *   acostado, o la letra al 200 %, que agranda los márgenes en rem pero no el mapa (V2-022).
 * - `repartidos`: con la fecha en una segunda fila, el zoom va a su lado y la brújula encima del botón de ubicación.
 *   En fila quedaban a media altura y tapaban casi todo el mapa.
 * - `abajo`: con la fecha en una segunda fila y sin sitio para repartirlos, los tres a la izquierda del botón de
 *   ubicación.
 * - `pegado`: si ahí el zoom chocaría con el botón de la fecha, encima del botón de ubicación y casi sin hueco.
 */
export type RepartoDeControles = "columna" | "fila" | "repartidos" | "abajo" | "pegado";

/** El margen y la fecha (4,125 rem + 16 px), 4 px de hueco, el zoom (93 px) y el botón de ubicación con sus márgenes (1,25 rem + 44 px). */
const anchoJuntoALaFecha = (rem: number) => 5.375 * rem + 157;

/**
 * La columna arranca bajo la fila de filtros (`ARRIBA_DE_CONTROLES`: 2 rem más el alto de un chip, 44 px o
 * 1 rem + 18 px), ocupa 140 px (dos grupos de 44 px y 44 px de brújula con sus huecos) y tiene que terminar antes
 * del botón de ubicación, que ocupa 2,25 rem + 44 px desde abajo, más 0,5 rem de hueco:
 * 2 + 2,25 + 0,5 = 4,75 rem y 140 + 44 = 184 px.
 *
 * Repartidos, a lo ancho entran los márgenes, el botón de fecha (4,125 rem + 28 px), el zoom (90 px) y 8 px de
 * hueco; a lo alto, dos filas de chips (1,25 rem), 8 px, la brújula (46 px), otros 8 px y el botón de ubicación.
 */
export function repartoDeControles(altoMapaPx: number, remPx: number, anchoMapaPx = Infinity): RepartoDeControles {
  const rem = remPx > 0 ? remPx : 16;
  const chip = Math.max(44, rem + 18);
  if (anchoMapaPx <= ANCHO_DE_UNA_FILA * rem) {
    const cabe = anchoMapaPx >= 5.625 * rem + 126 && altoMapaPx >= 3.5 * rem + 2 * chip + 106;
    if (cabe) return "repartidos";
    // `abajo` empieza a 76 px o 2,25 rem del borde y mide 46; la fecha termina en 1,25 rem y dos chips.
    const chocaConLaFecha =
      altoMapaPx - Math.max(76, 2.25 * rem) - 46 < 1.25 * rem + 2 * chip && anchoMapaPx < anchoJuntoALaFecha(rem);
    return chocaConLaFecha && altoMapaPx >= 3 * rem + chip + 92 ? "pegado" : "abajo";
  }
  return altoMapaPx < 4.75 * rem + chip + 184 ? "fila" : "columna";
}

/**
 * Dónde van el + y el − del mapa ligero, sobre el botón de ubicación:
 * - `columna`: apilados.
 * - `fila`: lado a lado, si apilados llegarían a los filtros.
 * - `junto`: a la izquierda del botón de ubicación, si con la fecha en una segunda fila tampoco caben encima.
 * - `pegado`: como `fila` y sin hueco, si a la izquierda chocarían con el botón de la fecha.
 */
export type RepartoDelZoom = "columna" | "fila" | "junto" | "pegado";

/**
 * Apilados ocupan 90 px desde 4,5 rem + 44 px del borde de abajo. En fila, 46 px y 8 de hueco sobre el botón de
 * ubicación (2,25 rem + 44 px), bajo el primer renglón de filtros (0,75 rem y un chip).
 * `filtrosPx`: el alto de los filtros con su margen.
 */
export function repartoDelZoom(
  { alto, ancho }: { alto: number; ancho: number },
  remPx: number,
  filtrosPx: number,
): RepartoDelZoom {
  const rem = remPx > 0 ? remPx : 16;
  if (alto >= filtrosPx + 90 + 4.5 * rem + 44) return "columna";
  if (ancho >= ANCHO_DE_UNA_FILA * rem || alto >= 3 * rem + Math.max(44, rem + 18) + 98) return "fila";
  return ancho >= anchoJuntoALaFecha(rem) ? "junto" : "pegado";
}

/** `abajo`: a la altura del botón de ubicación, sin tapar el texto del primer renglón de los créditos (a 58–74 px). */
export const CONTROLES_ABAJO = { bottom: "max(2.25rem, 76px)", right: "calc(1.25rem + 44px)" };

/** `pegado`: 2 px sobre el botón de ubicación. */
export const CONTROLES_PEGADOS = { bottom: "calc(2.25rem + 44px + 2px)" };

/** Desde dónde baja la columna de controles: los márgenes de la fila de filtros, un chip y 0,5 rem. */
export const ARRIBA_DE_CONTROLES = "calc(2rem + max(44px, 1rem + 18px))";
