"use client";

import * as m from "motion/react-m";
import type { ComponentProps } from "react";
import { RESORTE_VISTO } from "@/lib/movimiento";
import { useEntrada } from "./ProveedorMovimiento";

/** Lo que confirma que algo se hizo: crece con un resorte al aparecer. No se funde: se ve desde el primer cuadro. */
export function Crece(props: Omit<ComponentProps<typeof m.span>, "initial" | "animate" | "transition">) {
  return <m.span {...props} initial={useEntrada({ scale: 0.5 })} animate={{ scale: 1 }} transition={RESORTE_VISTO} />;
}
