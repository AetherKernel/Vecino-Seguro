"use client";

import { useEffect, useReducer } from "react";

/** Vuelve a dibujar la pantalla al llegar esa hora, o al volver a ella si el teléfono estuvo dormido. */
export function useRedibujarA(hora: number | null) {
  const [, redibujar] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    if (hora === null) return;
    const espera = window.setTimeout(redibujar, Math.max(0, hora - Date.now()) + 50);
    document.addEventListener("visibilitychange", redibujar);
    return () => {
      window.clearTimeout(espera);
      document.removeEventListener("visibilitychange", redibujar);
    };
  }, [hora]);
}
