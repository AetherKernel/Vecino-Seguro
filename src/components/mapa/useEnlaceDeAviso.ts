"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { crearEnlaceDeAviso, type EnlaceDeAviso } from "@/lib/mapa/enlace";

/** Pone en la dirección el aviso `abierto` (o el que se está por abrir) y avisa cuando «Atrás» o «Adelante» lo cambian. */
export function useEnlaceDeAviso(abierto: string | null, alIr: (id: string | null) => void) {
  const enlace = useRef<EnlaceDeAviso | null>(null);
  const alMoverse = useRef(alIr);
  alMoverse.current = alIr;
  useLayoutEffect(() => {
    const nuevo = crearEnlaceDeAviso(window, (id) => alMoverse.current(id));
    enlace.current = nuevo;
    return nuevo.soltar;
  }, []);

  // Solo cuando cambia: en el primer dibujo todavía no se leyó la dirección, y un `null` la borraría.
  const previo = useRef(abierto);
  useEffect(() => {
    if (previo.current === abierto) return;
    previo.current = abierto;
    enlace.current?.poner(abierto);
  }, [abierto]);
}
