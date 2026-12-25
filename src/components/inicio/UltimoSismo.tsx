"use client";

import { useSismosOficiales } from "@/components/sismos/useSismosOficiales";
import { Icono } from "@/components/ui/Icono";
import { Tarjeta } from "@/components/ui/primitivos";
import { tiempoRelativo } from "@/lib/formato";
import { textoSinSismos } from "@/lib/sismos-oficiales";

/**
 * El último sismo que publicó el IGP. Es lo único "vivo" en cualquier zona, así que la
 * portada nunca queda vacía. La app no detecta nada: la detección es del IGP.
 */
export function UltimoSismo() {
  const { sismos, cargando, degradado, noDisponible, ahora } = useSismosOficiales();
  const ultimo = sismos[0]?.sismo;

  return (
    <Tarjeta como="div" className="flex items-start gap-3">
      <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-superficie-alta text-suave">
        <Icono nombre="sismo" className="h-4 w-4" />
      </span>
      <div className="min-w-0 flex-1">
        <h3 className="text-base font-semibold text-texto">Último sismo en el Perú</h3>
        {ultimo ? (
          <>
            <p className="mt-0.5 text-base leading-relaxed text-texto">
              Magnitud {ultimo.magnitud.toFixed(1)} · {tiempoRelativo(ultimo.ocurridoEn, ahora)}
            </p>
            <p className="text-base leading-relaxed text-suave">{ultimo.referencia}</p>
            <p className="mt-0.5 text-base leading-relaxed text-tenue">Dato del IGP. Puede estar lejos de Lima y Callao.</p>
          </>
        ) : (
          <p className="mt-0.5 text-base leading-relaxed text-suave">
            {cargando ? "Consultando al IGP…" : textoSinSismos({ degradado, noDisponible })}
          </p>
        )}
      </div>
    </Tarjeta>
  );
}
