/** Con el mapa más angosto que esto, en rem, la fecha baja a una segunda fila (`@max-[14rem]` en `MapaReportes`). */
const ANCHO_DE_UNA_FILA = 14;

/**
 * ¿Hay sitio para apilar zoom y brújula en una columna sin pisar «Mostrar mi ubicación»?
 * Con un mapa bajo —un teléfono acostado, o la letra al 200 %, que agranda los márgenes en
 * rem pero no el mapa— la columna choca con ese botón. Entonces los controles van en fila,
 * justo encima de él (V2-022).
 *
 * La columna arranca bajo la fila de filtros (`ARRIBA_DE_CONTROLES`: 2 rem más el alto de un chip, 44 px o
 * 1 rem + 18 px), ocupa 140 px (dos grupos de 44 px y 44 px de brújula con sus huecos) y tiene que terminar antes
 * del botón de ubicación, que ocupa 2,25 rem + 44 px desde abajo, más 0,5 rem de hueco:
 * 2 + 2,25 + 0,5 = 4,75 rem y 140 + 44 = 184 px. Con dos filas de filtros va siempre en fila.
 */
export function controlesEnFila(altoMapaPx: number, remPx: number, anchoMapaPx = Infinity): boolean {
  const rem = remPx > 0 ? remPx : 16;
  return anchoMapaPx <= ANCHO_DE_UNA_FILA * rem || altoMapaPx < 4.75 * rem + Math.max(44, rem + 18) + 184;
}

/** Desde dónde baja la columna de controles: los márgenes de la fila de filtros, un chip y 0,5 rem. */
export const ARRIBA_DE_CONTROLES = "calc(2rem + max(44px, 1rem + 18px))";
