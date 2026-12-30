"use client";

import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import type { ReactNode } from "react";
import { TRANSICION_LISTA, TRANSICION_SALIDA } from "@/lib/movimiento";
import { useEntrada, useMovimiento } from "./ProveedorMovimiento";
import { useAlSalir } from "./useAlSalir";

/** De dónde llega cada uno, que es a donde se va. De lado, no pasa del margen de la pantalla (16 px). */
const DESDE = { abajo: { x: 0, y: 8 }, izquierda: { x: -16, y: 0 }, derecha: { x: 16, y: 0 } } as const;

/**
 * Un contenido que toma el lugar de otro cuando cambia `clave`. El que se va se funde sin ocupar sitio, y
 * Motion lo deja `inert`: no se lee ni se enfoca. El primero que se ve no entra: ya está.
 */
export function Relevo({
  clave,
  desde = "abajo",
  className,
  children,
}: {
  clave: string;
  desde?: keyof typeof DESDE;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className="relative">
      <AnimatePresence initial={false}>
        <Cara key={clave} desde={desde} className={className}>
          {children}
        </Cara>
      </AnimatePresence>
    </div>
  );
}

function Cara({ desde, className, children }: { desde: keyof typeof DESDE; className?: string; children: ReactNode }) {
  const mueve = useMovimiento();
  const { x, y } = DESDE[desde];
  const inicial = useEntrada({ opacity: 0, x, y });
  return (
    <m.div
      {...useAlSalir<HTMLDivElement>()}
      initial={inicial}
      animate={{ opacity: 1, x: 0, y: 0, transition: TRANSICION_LISTA }}
      exit={mueve ? { opacity: 0, x, transition: TRANSICION_SALIDA } : undefined}
      className={className}
    >
      {children}
    </m.div>
  );
}
