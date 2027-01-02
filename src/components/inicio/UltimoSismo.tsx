"use client";

import Link from "next/link";
import { useState } from "react";
import { useSismosOficiales } from "@/components/sismos/useSismosOficiales";
import { Icono } from "@/components/ui/Icono";
import { Tarjeta } from "@/components/ui/primitivos";
import { tiempoRelativo } from "@/lib/formato";
import { pedirSismos } from "@/lib/mapa/sismos-pedidos";
import { textoSinSismos } from "@/lib/sismos-oficiales";

/** Con el largo de un sismo, sin ser ninguno: guarda el alto mientras se consulta al IGP, y al llegar nada se mueve. */
const HUECO = { magnitud: 0, referencia: "Lugar del sismo, provincia y región" };

function Datos({ sismo, hace, km = null }: { sismo: typeof HUECO; hace: string; km?: number | null }) {
  return (
    <>
      <p className="mt-0.5 text-base leading-relaxed text-texto">
        Magnitud {sismo.magnitud.toFixed(1)} · {hace}
      </p>
      <p className="text-base leading-relaxed text-suave">{sismo.referencia}</p>
      {/* La frase larga guarda su sitio: al llegar la ubicación nada se mueve. */}
      <p className="mt-0.5 grid text-base leading-relaxed text-tenue *:col-start-1 *:row-start-1">
        <span className={km === null ? undefined : "invisible"}>Dato del IGP. Puede estar lejos de Lima y Callao.</span>
        {km === null ? null : <span>Dato del IGP. A {km} km de ti.</span>}
      </p>
    </>
  );
}

/**
 * El último sismo que publicó el IGP. Es lo único "vivo" en cualquier zona, así que la
 * portada nunca queda vacía. La app no detecta nada: la detección es del IGP. Con un sismo, toda la tarjeta
 * abre el Mapa en «Sismos IGP»; sin ninguno no hay nada que abrir.
 */
export function UltimoSismo() {
  const { sismos, cargando, degradado, noDisponible, ahora } = useSismosOficiales();
  const ultimo = sismos[0]?.sismo;
  /** Solo se funde si llegó después que la pantalla. */
  const [esperaba] = useState(cargando);

  return (
    <Tarjeta como="div" className={`relative isolate flex flex-wrap items-start gap-3 ${ultimo ? "border-tenue" : ""}`}>
      <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-superficie-alta text-suave">
        <Icono nombre="sismo" className="h-4 w-4" />
      </span>
      <div className="min-w-[min(100%,10rem)] flex-1">
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-base font-semibold text-texto">
            {ultimo ? (
              // El enlace es el título y se estira sobre la tarjeta: al llegar el sismo nada se vuelve a montar. Va
              // encima (`z-1`) porque lo que aparece con un fundido queda por delante.
              <Link href="/mapa" onNavigate={pedirSismos} className="after:absolute after:inset-0 after:z-1">
                Último sismo en el Perú
              </Link>
            ) : (
              "Último sismo en el Perú"
            )}
          </h3>
          {/* Mientras se consulta ya tiene su sitio, sin verse. */}
          {ultimo || cargando ? (
            <Icono nombre="flecha" className={`mt-1 h-4 w-4 shrink-0 text-suave ${ultimo ? "" : "invisible"}`} />
          ) : null}
        </div>
        {ultimo ? (
          <div className={esperaba ? "aparecer" : undefined}>
            <Datos sismo={ultimo} hace={tiempoRelativo(ultimo.ocurridoEn, ahora)} km={sismos[0]?.alerta.distanciaKm} />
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
