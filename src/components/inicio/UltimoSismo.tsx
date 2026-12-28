"use client";

import { useState } from "react";
import { useSismosOficiales } from "@/components/sismos/useSismosOficiales";
import { Icono } from "@/components/ui/Icono";
import { Tarjeta } from "@/components/ui/primitivos";
import { tiempoRelativo } from "@/lib/formato";
import { textoSinSismos } from "@/lib/sismos-oficiales";

/** Con el largo de un sismo, sin ser ninguno: guarda el alto mientras se consulta al IGP, y al llegar nada se mueve. */
const HUECO = { magnitud: 0, referencia: "Lugar del sismo, provincia y región" };

function Datos({ sismo, hace }: { sismo: typeof HUECO; hace: string }) {
  return (
    <>
      <p className="mt-0.5 text-base leading-relaxed text-texto">
        Magnitud {sismo.magnitud.toFixed(1)} · {hace}
      </p>
      <p className="text-base leading-relaxed text-suave">{sismo.referencia}</p>
      <p className="mt-0.5 text-base leading-relaxed text-tenue">Dato del IGP. Puede estar lejos de Lima y Callao.</p>
    </>
  );
}

/**
 * El último sismo que publicó el IGP. Es lo único "vivo" en cualquier zona, así que la
 * portada nunca queda vacía. La app no detecta nada: la detección es del IGP.
 */
export function UltimoSismo() {
  const { sismos, cargando, degradado, noDisponible, ahora } = useSismosOficiales();
  const ultimo = sismos[0]?.sismo;
  /** Solo se funde si llegó después que la pantalla. */
  const [esperaba] = useState(cargando);

  return (
    <Tarjeta como="div" className="flex flex-wrap items-start gap-3">
      <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-superficie-alta text-suave">
        <Icono nombre="sismo" className="h-4 w-4" />
      </span>
      <div className="min-w-[min(100%,10rem)] flex-1">
        <h3 className="text-base font-semibold text-texto">Último sismo en el Perú</h3>
        {ultimo ? (
          <div className={esperaba ? "aparecer" : undefined}>
            <Datos sismo={ultimo} hace={tiempoRelativo(ultimo.ocurridoEn, ahora)} />
          </div>
        ) : cargando ? (
          <div className="grid *:col-start-1 *:row-start-1">
            <p className="mt-0.5 text-base leading-relaxed text-suave">Consultando al IGP…</p>
            <div aria-hidden className="invisible">
              <Datos sismo={HUECO} hace="hace un rato" />
            </div>
          </div>
        ) : (
          <p className="mt-0.5 text-base leading-relaxed text-suave">
            {textoSinSismos({ degradado, noDisponible })}
          </p>
        )}
      </div>
    </Tarjeta>
  );
}
