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

/** La mitad del área de toque del marcador de un familiar. */
const MEDIO_MARCADOR_PX = 22;

/**
 * Las pastillas del Mapa («Ver todos» y las de ubicación) van pegadas abajo y crecen con la letra: en esta franja,
 * en rem desde el borde inferior, pueden tapar un marcador.
 */
const FRANJA_DE_PASTILLAS_REM = 7;

/** ¿Algún familiar quedó donde van las pastillas? `remPx` es el tamaño de la letra base. */
export function hayFamiliarAbajo(
  puntos: readonly { x: number; y: number }[],
  { ancho, alto }: Pick<CajaVisible, "ancho" | "alto">,
  remPx: number,
): boolean {
  return puntos.some(
    (p) =>
      p.x >= -MEDIO_MARCADOR_PX &&
      p.x <= ancho + MEDIO_MARCADOR_PX &&
      p.y >= alto - FRANJA_DE_PASTILLAS_REM * remPx &&
      p.y <= alto + MEDIO_MARCADOR_PX,
  );
}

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
