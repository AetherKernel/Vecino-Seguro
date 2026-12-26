"use client";

import { AnimatePresence, useIsPresent, usePresenceData } from "motion/react";
import * as m from "motion/react-m";
import { Children, isValidElement, type ReactNode } from "react";
import { RESORTE, TRANSICION, TRANSICION_SALIDA } from "@/lib/movimiento";
import { useEntrada, useMovimiento } from "./ProveedorMovimiento";
import { useAlSalir } from "./useAlSalir";

/**
 * Bloques uno debajo de otro que no saltan cuando la persona quita o abre uno: el que se va se funde y
 * los de abajo se deslizan a su sitio. Eso pasa solo si en ese mismo cambio cambió `cuando`. Lo que llega
 * o se va por su cuenta no arrastra a nadie: el navegador ya sujeta lo que se está leyendo, y se vería
 * correr algo que estaba quieto. Lo nuevo entra con un fundido; lo que ya estaba al abrir, no.
 *
 * Se separa con `gap`, y de los lados con `mx-*`: lo que se va deja de contar y ocupa todo el ancho.
 */
export function ListaViva({ cuando, className = "gap-2", children }: { cuando: number; className?: string; children: ReactNode }) {
  return (
    <div className={`relative flex flex-col ${className}`}>
      <AnimatePresence initial={false} custom={cuando}>
        {Children.toArray(children)
          .filter(isValidElement)
          .map((hijo) => (
            <Fila key={hijo.key} cuando={cuando}>
              {hijo}
            </Fila>
          ))}
      </AnimatePresence>
    </div>
  );
}

function Fila({ cuando, children }: { cuando: number; children: ReactNode }) {
  const seMueve = useMovimiento();
  const sigue = useIsPresent();
  // La que se va conserva su último `cuando` y recibe de la lista el de ahora: si no coinciden, la quitó la persona.
  const deLaLista: unknown = usePresenceData();
  const seFunde = seMueve && deLaLista !== cuando;
  return (
    <m.div
      {...useAlSalir<HTMLDivElement>()}
      hidden={!sigue && !seFunde}
      layout="position"
      layoutDependency={cuando}
      initial={useEntrada({ opacity: 0, y: 10 })}
      animate={{ opacity: 1, y: 0 }}
      exit={seFunde ? { opacity: 0, transition: TRANSICION_SALIDA } : undefined}
      transition={{ ...TRANSICION, layout: RESORTE }}
    >
      {children}
    </m.div>
  );
}
