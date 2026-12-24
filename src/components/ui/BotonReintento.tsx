"use client";

import type { ReactNode } from "react";
import { Boton, type VarianteBoton } from "./Boton";
import { useRecargaSegura } from "./useRecargaSegura";

/**
 * «Reintentar» para una parte que no cargó. Si ya falló más de una vez suele ser una versión nueva
 * de la app, y entonces ofrece recargar la página, pero solo cuando hay red.
 */
export function BotonReintento({
  fallos,
  reintentar,
  variante,
  className,
  textoReintentar = "Reintentar",
  textoRecargar = "Recargar",
}: {
  fallos: number;
  reintentar: () => void;
  variante?: Exclude<VarianteBoton, "icono">;
  className?: string;
  textoReintentar?: ReactNode;
  textoRecargar?: ReactNode;
}) {
  const { estado, recargar } = useRecargaSegura();
  const toca = fallos > 1;
  return (
    <>
      <Boton
        variante={variante}
        onClick={toca ? () => recargar() : reintentar}
        cargando={estado === "probando"}
        className={className}
      >
        {estado === "probando" ? "Probando…" : toca ? textoRecargar : textoReintentar}
      </Boton>
      {toca ? (
        <p role="status" className="w-full text-center text-xs font-medium text-ambar">
          {estado === "sin_red" ? "Todavía no hay conexión." : null}
        </p>
      ) : null}
    </>
  );
}
