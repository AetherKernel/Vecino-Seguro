"use client";

import * as m from "motion/react-m";
import { svgDeCategoria } from "@/lib/mapa/marcas";
import { CURVA, RESORTE, TRANSICION_SALIDA } from "@/lib/movimiento";
import type { IdCategoria } from "@/lib/tipos";
import { useEntrada } from "./ProveedorMovimiento";

/** El tamaño de los demás puntos, medido desde el del elegido (`.punto-elegido` lo agranda 1,36 veces). */
const COMO_LOS_DEMAS = 1 / 1.36;

/**
 * El aviso elegido en el mapa: crece desde el tamaño de los demás, suelta un halo una sola vez y, al dejar de
 * estar elegido, vuelve. Va encima de su punto, que sigue debajo. Lo usan los dos mapas, dentro de
 * `AnimatePresence`.
 */
export function PuntoElegido({
  categoria,
  color,
  demora = 0,
}: {
  categoria: IdCategoria;
  color: string;
  /** Segundos que espera el halo: lo que tarda la cámara en llegar, si el punto no estaba a la vista. */
  demora?: number;
}) {
  const desde = useEntrada({ scale: COMO_LOS_DEMAS });
  const halo = useEntrada({ scale: 1, opacity: 0.55 });
  return (
    <span className="punto-elegido" style={{ color }}>
      <m.span
        initial={halo}
        animate={{ scale: 2.7, opacity: 0 }}
        exit={{ opacity: 0, transition: TRANSICION_SALIDA }}
        transition={{ duration: 0.6, delay: demora, ease: CURVA.app }}
      />
      <m.span
        initial={desde}
        animate={{ scale: 1 }}
        exit={{ scale: COMO_LOS_DEMAS, transition: TRANSICION_SALIDA }}
        transition={RESORTE}
        dangerouslySetInnerHTML={{ __html: svgDeCategoria(categoria) }}
      />
    </span>
  );
}

/** El aviso de la fila que se señala en la lista: su punto con un anillo, también si está dentro de un grupo. */
export function PuntoSenalado({ categoria, color }: { categoria: IdCategoria; color: string }) {
  return (
    <m.span
      className="punto-senalado"
      style={{ color }}
      initial={useEntrada({ opacity: 0, scale: 0.7 })}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, transition: TRANSICION_SALIDA }}
      transition={RESORTE}
    >
      <span dangerouslySetInnerHTML={{ __html: svgDeCategoria(categoria) }} />
    </m.span>
  );
}
