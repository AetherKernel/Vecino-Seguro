/**
 * ¿Hay sitio para apilar zoom y brújula en una columna sin pisar «Mostrar mi ubicación»?
 * Con un mapa bajo —un teléfono acostado, o la letra al 200 %, que agranda los márgenes en
 * rem pero no el mapa— la columna choca con ese botón. Entonces los controles van en fila,
 * justo encima de él (V2-022).
 *
 * La columna arranca a 7 rem del borde de arriba (para dejar pasar los filtros), ocupa 140 px
 * (dos grupos de 44 px y 44 px de brújula con sus huecos) y tiene que terminar antes del botón
 * de ubicación, que ocupa 2,25 rem + 44 px desde abajo, más 0,5 rem de hueco:
 * 7 + 2,25 + 0,5 = 9,75 rem y 140 + 44 = 184 px. Se suman 16 px de margen.
 */
export function controlesEnFila(altoMapaPx: number, remPx: number): boolean {
  const rem = remPx > 0 ? remPx : 16;
  return altoMapaPx < 9.75 * rem + 200;
}
