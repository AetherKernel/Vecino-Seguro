"use client";

import { useCallback, useState } from "react";
import { recargarSiHayRed } from "@/lib/fallo-descarga";

export type EstadoRecarga = "quieto" | "probando" | "sin_red";

/**
 * Recarga la página (o abre `destino` desde cero) solo si el servidor responde. Sin red avisa con
 * `sin_red` y la pantalla se queda: recargar la cambiaría por la página de error del navegador.
 */
export function useRecargaSegura(): {
  estado: EstadoRecarga;
  recargar: (destino?: string) => void;
} {
  const [estado, setEstado] = useState<EstadoRecarga>("quieto");
  const recargar = useCallback((destino?: string) => {
    setEstado("probando");
    void recargarSiHayRed(
      () => fetch("/icon.svg", { cache: "no-store" }),
      () => (destino ? window.location.assign(destino) : window.location.reload()),
    ).then((r) => {
      if (r === "sin_red") setEstado("sin_red");
    });
  }, []);
  return { estado, recargar };
}
