"use client";

import { useEffect, useState, type ComponentType, type ReactNode } from "react";
import { crearCargador } from "@/lib/carga-diferida";

export interface FalloDeCarga {
  /** Vuelve a pedir la parte que faltó. */
  reintentar: () => void;
  /** Cuántas veces falló: si insiste, suele ser una versión nueva de la app y toca recargar. */
  fallos: number;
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
    const [fallado, setFallado] = useState(false);

    useEffect(() => {
      if (Contenido) return;
      let vigente = true;
      cargador.cargar().then(
        (c) => {
          if (vigente) setContenido(() => c);
        },
        () => {
          if (!vigente) return;
          setFallado(true);
          setFallos((n) => n + 1);
        },
      );
      return () => {
        vigente = false;
      };
    }, [Contenido, intento]);

    if (Contenido) return <Contenido {...props} />;
    if (fallado) {
      const reintentar = () => {
        setFallado(false);
        setIntento((n) => n + 1);
      };
      return fallo(props, { reintentar, fallos });
    }
    return Cargando ? <Cargando /> : null;
  };
}
