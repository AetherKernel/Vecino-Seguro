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
      className="space-y-1.5 rounded-tarjeta border border-borde bg-fondo p-2 text-texto max-[359px]:p-1"
    >
      <div className="flex items-center justify-between gap-1">
        <p className="truncate text-xs font-semibold text-texto">Tu zona</p>
        <span className="rounded-full bg-marca/20 px-1.5 py-0.5 text-xs font-semibold text-marca">
          3
        </span>
      </div>
      <div className="flex flex-wrap gap-1 rounded-xl border border-borde bg-superficie p-1.5 max-[359px]:p-1">
        {CATEGORIAS.map((c) => (
          <span
            key={c.id}
            className="inline-flex max-w-full items-center gap-1 rounded-full px-1.5 py-0.5 text-xs font-medium max-[359px]:px-1 max-[11rem]:gap-0.5 max-[11rem]:px-0.5"
            style={{ color: c.color, background: tinte(c.color, 14) }}
          >
            <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: c.color }} />
            {/* Con letra grande la palabra se corta: es una muestra y no debe ensanchar la página (V2-078). */}
            <span className="truncate">{c.nombre.split(" ")[0]}</span>
          </span>
        ))}
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-1.5">
        <span className="truncate rounded-lg bg-marca py-1.5 text-center text-xs font-semibold text-sobre-marca">
          Reportar
        </span>
        <span className="rounded-lg border-2 border-borde-emergencia bg-emergencia px-2 py-1.5 text-xs font-bold text-sobre-emergencia">
          105
        </span>
      </div>
    </div>
  );
}
