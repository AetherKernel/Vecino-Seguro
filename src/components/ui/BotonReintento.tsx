"use client";

import type { ReactNode } from "react";
import { useRecargaSegura } from "./useRecargaSegura";

/**
 * «Reintentar» para una parte que no cargó. Si ya falló más de una vez suele ser una versión nueva
 * de la app, y entonces ofrece recargar la página, pero solo cuando hay red.
 */
export function BotonReintento({
  fallos,
  reintentar,
  className,
  textoReintentar = "Reintentar",
  textoRecargar = "Recargar",
}: {
  fallos: number;
  reintentar: () => void;
  className: string;
  textoReintentar?: ReactNode;
  textoRecargar?: ReactNode;
}) {
  const { estado, recargar } = useRecargaSegura();
  const toca = fallos > 1;
  return (
    <>
      <button
        type="button"
        onClick={toca ? () => recargar() : reintentar}
        disabled={estado === "probando"}
        className={className}
      >
        {estado === "probando" ? "Probando…" : toca ? textoRecargar : textoReintentar}
      </button>
      {toca ? (
        <p role="status" className="w-full text-center text-xs font-medium text-ambar">
          {estado === "sin_red" ? "Todavía no hay conexión." : null}
        </p>
      ) : null}
    </>
  );
}
