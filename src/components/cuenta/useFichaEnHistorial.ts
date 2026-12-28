"use client";

import { useEffect, useRef, useState } from "react";
import { crearFichaEnHistorial, idDeFicha, type FichaEnHistorial } from "@/lib/ficha-en-historial";

/** El id de la ficha abierta, unido al historial: «Atrás» la cierra y recargar la vuelve a abrir (V2-131). */
export function useFichaEnHistorial() {
  const [id, setId] = useState<string | null>(null);
  /** La abierta ahora mismo, para quien cierra desde un dibujo anterior. */
  const actual = useRef<string | null>(null);
  const ficha = useRef<FichaEnHistorial | null>(null);
  useEffect(() => {
    const ir = (nuevo: string | null) => {
      actual.current = nuevo;
      setId(nuevo);
    };
    const nueva = crearFichaEnHistorial(window, ir);
    ficha.current = nueva;
    ir(idDeFicha(window.history.state));
    return nueva.soltar;
  }, []);
  const poner = (nuevo: string | null) => {
    actual.current = nuevo;
    setId(nuevo);
    ficha.current?.poner(nuevo);
  };
  return {
    id,
    abrir: (nuevo: string) => poner(nuevo),
    /** Cierra solo esa: un borrado que termina tarde no cierra otra que se abrió después. */
    cerrar: (cual: string | null) => {
      if (actual.current === cual) poner(null);
    },
  };
}
