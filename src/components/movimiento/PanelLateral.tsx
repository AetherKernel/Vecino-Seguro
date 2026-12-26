"use client";

import * as m from "motion/react-m";
import type { ComponentProps } from "react";
import { CURVA, DURACION, RESORTE } from "@/lib/movimiento";
import { useEntrada, useMovimiento } from "./ProveedorMovimiento";

const FUERA = { x: "100%" };
/** Un resorte: al reabrirlo mientras sale, da la vuelta sin tirón. Sin rebote, que dejaría una franja vacía. */
const LLEGA = { ...RESORTE, bounce: 0 };
const SE_VA = { ...FUERA, transition: { duration: DURACION.media, ease: CURVA.salida } };

/**
 * Una sección que entra y sale por la derecha. Va dentro de `AnimatePresence` y se monta al abrirse:
 * ahí decide de dónde parte (`useEntrada`).
 */
export function PanelLateral(props: ComponentProps<typeof m.section>) {
  const desde = useEntrada(FUERA);
  // Motion mira el ajuste de menos movimiento solo al montar: si cambia con el panel abierto, se va de golpe.
  const seMueve = useMovimiento();
  return (
    <m.section
      {...props}
      initial={desde}
      animate={{ x: 0 }}
      exit={seMueve ? SE_VA : undefined}
      transition={LLEGA}
    />
  );
}
