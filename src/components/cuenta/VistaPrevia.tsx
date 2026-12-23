import type { CSSProperties } from "react";
import { CATEGORIAS, tinte } from "@/lib/categorias";
import type { EstiloApp } from "@/lib/estilos/tipos";
import { variablesCompletas } from "@/lib/estilos/variables";

/**
 * Vista previa real de un estilo: pinta las variables de ESE estilo sobre un contenedor propio.
 * Lo fijo del sistema (emergencia y categorías) se ve igual en todos, a propósito.
 */
export function VistaPrevia({ estilo }: { estilo: EstiloApp }) {
  const variables = variablesCompletas(estilo) as CSSProperties;
  return (
    <div
      aria-hidden="true"
      style={variables}
      className="space-y-1.5 rounded-tarjeta border border-borde bg-fondo p-2 text-texto"
    >
      <div className="flex items-center justify-between gap-1">
        <p className="truncate text-xs font-semibold text-texto">Tu zona</p>
        <span className="rounded-full bg-marca/20 px-1.5 py-0.5 text-xs font-semibold text-marca">
          3
        </span>
      </div>
      <div className="flex flex-wrap gap-1 rounded-xl border border-borde bg-superficie p-1.5">
        {CATEGORIAS.map((c) => (
          <span
            key={c.id}
            className="inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-xs font-medium"
            style={{ color: c.color, background: tinte(c.color, 14) }}
          >
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: c.color }} />
            {c.nombre.split(" ")[0]}
          </span>
        ))}
      </div>
      <div className="grid grid-cols-[1fr_auto] gap-1.5">
        <span className="grid place-items-center rounded-lg bg-marca py-1.5 text-xs font-semibold text-sobre-marca">
          Reportar
        </span>
        <span className="rounded-lg border-2 border-borde-emergencia bg-emergencia px-2 py-1.5 text-xs font-bold text-sobre-emergencia">
          105
        </span>
      </div>
    </div>
  );
}
