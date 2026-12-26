"use client";

import * as m from "motion/react-m";
import type { ComponentProps } from "react";
import { CURVA, DURACION } from "@/lib/movimiento";
import { useEntrada } from "./ProveedorMovimiento";

const FUERA = { x: "100%" };

/**
 * Una sección que entra y sale por la derecha. Va dentro de `AnimatePresence` y se monta al abrirse:
 * ahí decide de dónde parte (`useEntrada`). Sin rebote, que dejaría una franja vacía a la derecha.
 */
export function PanelLateral(props: ComponentProps<typeof m.section>) {
  const desde = useEntrada(FUERA);
  return (
    <m.section
      {...props}
      initial={desde}
      animate={{ x: 0 }}
      exit={{ ...FUERA, transition: { duration: DURACION.media, ease: CURVA.hoja } }}
      transition={{ duration: DURACION.hoja, ease: CURVA.hoja }}
    />
  );
}
