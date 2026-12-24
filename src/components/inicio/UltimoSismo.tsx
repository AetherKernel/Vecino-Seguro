"use client";

import { useSismosOficiales } from "@/components/sismos/useSismosOficiales";
import { Icono } from "@/components/ui/Icono";
import { tiempoRelativo } from "@/lib/formato";

/**
 * El último sismo que publicó el IGP. Es lo único "vivo" en cualquier zona, así que la
 * portada nunca queda vacía. La app no detecta nada: la detección es del IGP.
 */
export function UltimoSismo() {
  const { sismos, cargando, degradado, ahora } = useSismosOficiales();
  const ultimo = sismos[0]?.sismo;

  return (
    <div className="tarjeta flex items-start gap-3 p-4">
      <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-superficie-alta text-info">
        <Icono nombre="sismo" className="h-4 w-4" />
      </span>
      <div className="min-w-0 flex-1">
        <h3 className="text-sm font-semibold text-texto">Último sismo en el Perú</h3>
        {ultimo ? (
          <>
            <p className="mt-0.5 text-sm leading-relaxed text-texto">
              Magnitud {ultimo.magnitud.toFixed(1)} · {tiempoRelativo(ultimo.ocurridoEn, ahora)}
            </p>
            <p className="text-xs leading-relaxed text-suave">{ultimo.referencia}</p>
            <p className="mt-0.5 text-xs text-tenue">Dato del IGP. Puede estar lejos de Lima y Callao.</p>
          </>
        ) : (
          <p className="mt-0.5 text-xs leading-relaxed text-suave">
            {cargando
              ? "Consultando al IGP…"
              : degradado
                ? "No pudimos consultar al IGP ahora. Vuelve a intentarlo en unos minutos."
                : "El IGP no tiene sismos recientes que mostrar."}
          </p>
        )}
      </div>
    </div>
  );
}
