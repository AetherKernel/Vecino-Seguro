"use client";

import { LayoutGroup } from "motion/react";
import * as m from "motion/react-m";
import { useEffect, useId, useRef, type CSSProperties, type ReactNode } from "react";
import { Icono } from "@/components/ui/Icono";
import { RESORTE, TRANSICION } from "@/lib/movimiento";
import { cuantoCorrer } from "@/lib/tira";
import { useEntrada } from "./ProveedorMovimiento";

/**
 * Un grupo donde se elige una sola cosa. El `id` es de este grupo y no de su etiqueta: los sismos repiten
 * «Cómo lo sentiste» en cada tarjeta, y sin él la marca de una tarjeta volaría hasta la otra.
 */
export function GrupoConSeleccion({
  etiqueta,
  elegido,
  desplaza,
  className,
  children,
}: {
  etiqueta: string;
  elegido: string | null;
  /** La tira se arrastra: Motion descuenta lo que esté corrida al medir. */
  desplaza: boolean;
  className: string;
  children: ReactNode;
}) {
  const grupo = useRef<HTMLDivElement>(null);
  // Un filtro cortado en el borde se puede tocar igual: al elegirlo, la tira se corre hasta que se vea entero.
  useEffect(() => {
    const chip = desplaza && elegido !== null && grupo.current?.querySelector('[aria-pressed="true"]');
    if (!chip || !grupo.current) return;
    const left = cuantoCorrer(chip.getBoundingClientRect(), grupo.current.getBoundingClientRect());
    // También con 0: si la tira seguía corriéndose por el toque anterior, se detiene aquí con el elegido a la vista.
    void grupo.current.scrollBy({ left });
  }, [desplaza, elegido]);
  return (
    <LayoutGroup id={useId()}>
      <m.div ref={grupo} layoutScroll={desplaza} role="group" aria-label={etiqueta} className={className}>
        {children}
      </m.div>
    </LayoutGroup>
  );
}

/**
 * La marca de lo elegido. Dónde está lo decide React, que la pone dentro de la opción elegida; Motion solo
 * la desliza desde la anterior. No recibe toques: mientras pasa sobre otra opción, se toca esa.
 */
export function MarcaDeSeleccion({
  de,
  className,
  style,
}: {
  /** La opción donde está: solo se mide cuando cambia. */
  de: string;
  className: string;
  style?: CSSProperties;
}) {
  return (
    <m.span
      aria-hidden="true"
      layoutId="seleccion"
      layoutDependency={de}
      initial={useEntrada({ opacity: 0 })}
      animate={{ opacity: 1 }}
      transition={{ ...TRANSICION, layout: RESORTE }}
      className={`pointer-events-none absolute -inset-px z-1 border ${className}`}
      // En `style` y no en una clase: así Motion lo corrige mientras la marca se estira.
      style={{ borderRadius: 22, ...style }}
    />
  );
}

/** El visto de lo elegido: se funde en el hueco que el icono y el texto le abren. */
export function Visto({ className }: { className: string }) {
  return (
    <span className={`absolute z-2 ${useEntrada("desplegado") || ""} ${className}`}>
      <Icono nombre="check" className="h-3.5 w-3.5" />
    </span>
  );
}
