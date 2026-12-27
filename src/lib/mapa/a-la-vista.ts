/** Si queda algún aviso en la parte del mapa que se ve: sin ninguno, la pantalla ofrece volver a ellos. */

/** El tamaño del mapa en px y lo que le tapan, arriba, los filtros y, abajo, los créditos. */
export interface CajaVisible {
  ancho: number;
  alto: number;
  arriba: number;
  abajo: number;
}

/** El radio del punto de un aviso: si asoma por el borde, todavía se ve. */
const ASOMA_PX = 11;

/** `puntos`: dónde cae cada aviso, en px desde la esquina del mapa. Sin avisos no hay nada que echar de menos. */
export function sinAvisosALaVista(puntos: readonly { x: number; y: number }[], caja: CajaVisible): boolean {
  return (
    puntos.length > 0 &&
    !puntos.some(
      (p) =>
        p.x >= -ASOMA_PX &&
        p.x <= caja.ancho + ASOMA_PX &&
        p.y >= caja.arriba - ASOMA_PX &&
        p.y <= caja.alto - caja.abajo + ASOMA_PX,
    )
  );
}
