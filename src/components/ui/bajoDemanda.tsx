"use client";

import { useEffect, useRef, useState, type ComponentType, type ReactNode } from "react";
import { crearCargador } from "@/lib/carga-diferida";

export interface FalloDeCarga {
  /** Vuelve a pedir la parte que faltó. */
  reintentar: () => void;
  /** Cuántas veces falló: si insiste, suele ser una versión nueva de la app y toca recargar. */
  fallos: number;
  /** Se está pidiendo otra vez: el fallo sigue en su sitio, así el botón tocado conserva el foco (V2-086). */
  probando: boolean;
}

/**
 * Un componente que se descarga al usarse y cuyo fallo se dice en su sitio, sin tumbar la pantalla.
 * Solo en el navegador: en el servidor pinta `cargando`.
 */
export function bajoDemanda<P extends object>(
  importar: () => Promise<ComponentType<P>>,
  opciones: {
    cargando?: ComponentType;
    fallo: (props: P, estado: FalloDeCarga) => ReactNode;
  },
): ComponentType<P> {
  const cargador = crearCargador(importar);
  const { cargando: Cargando, fallo } = opciones;

  return function BajoDemanda(props: P) {
    const [Contenido, setContenido] = useState<ComponentType<P> | null>(() => cargador.actual());
    const [fallos, setFallos] = useState(0);
    const [intento, setIntento] = useState(0);
    /** El último intento que falló; si es menor que `intento`, el nuevo sigue en curso. */
    const [fallado, setFallado] = useState<number | null>(null);

    useEffect(() => {
      if (Contenido) return;
      let vigente = true;
      cargador.cargar().then(
        (c) => {
          if (vigente) setContenido(() => c);
        },
        () => {
          if (!vigente) return;
          setFallado(intento);
          setFallos((n) => n + 1);
        },
      );
      return () => {
        vigente = false;
      };
    }, [Contenido, intento]);

    // Al llegar la parte, el botón tocado desaparece: el foco pasa a la región donde estaba, no a `body`.
    const region = useRef<HTMLElement | null>(null);
    useEffect(() => {
      if (!Contenido) return;
      if (document.activeElement === document.body) region.current?.focus({ preventScroll: true });
      region.current = null;
    }, [Contenido]);

    if (Contenido) return <Contenido {...props} />;
    if (fallado !== null) {
      const reintentar = () => {
        region.current = document.activeElement?.closest<HTMLElement>('[tabindex="-1"]') ?? null;
        setIntento((n) => n + 1);
      };
      return fallo(props, { reintentar, fallos, probando: fallado < intento });
    }
    return Cargando ? <Cargando /> : null;
  };
}
