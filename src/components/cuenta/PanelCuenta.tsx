"use client";

import Link from "next/link";
import { useState } from "react";
import { useApp } from "@/components/proveedores/AppProvider";
import { AccesoGoogle } from "@/components/cuenta/AccesoGoogle";
import { BorrarDatosLocales } from "@/components/cuenta/BorrarDatosLocales";
import { HojaDetalle } from "@/components/reportes/HojaDetalle";
import { TarjetaReporte } from "@/components/reportes/TarjetaReporte";
import { Icono } from "@/components/ui/Icono";
import { Aviso } from "@/components/ui/primitivos";
import { POLITICA_RECOMPENSA } from "@/lib/antisybil";
import { CONFIG } from "@/lib/config";
import { abreviarDireccion } from "@/lib/identidad";
import type { Reporte } from "@/lib/tipos";

/**
 * Cuenta: quien eres para la red, que limites evitan el abuso y el mecanismo que
 * protege tu identidad.
 */
export function PanelCuenta() {
  const { identidad, cuenta, misReportes, reiniciarDemo, cargando } = useApp();
  const [detalle, setDetalle] = useState<Reporte | null>(null);
  const [reiniciando, setReiniciando] = useState(false);

  const manejarReinicio = async () => {
    setReiniciando(true);
    await reiniciarDemo();
    setReiniciando(false);
  };

  return (
    <div className="space-y-6 px-4">
      <section>
        <h2 className="etiqueta-seccion mb-2">Tu identidad en la red</h2>
        <div className="tarjeta p-4">
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-superficie-alta text-marca">
              <Icono nombre="cuenta" className="h-6 w-6" />
            </span>
            <div className="min-w-0">
              <p className="text-base font-semibold text-texto">{identidad?.seudonimo ?? "…"}</p>
              <p className="font-mono text-xs text-tenue">
                {identidad ? abreviarDireccion(identidad.direccion) : ""}
              </p>
            </div>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-suave">
            {cuenta
              ? "Este es tu nombre de usuario inventado (alias) y es lo único que ve la red. Se deriva de tu cuenta, así que entrar desde otro teléfono te devuelve el mismo."
              : "Este es tu nombre de usuario inventado (alias) y es lo único que ve la red. Se creó solo en este teléfono."}
          </p>
        </div>
      </section>

      <AccesoGoogle />

      <section>
        <h2 className="etiqueta-seccion mb-2">Límites contra el abuso</h2>
        <ul className="tarjeta space-y-2 p-4">
          {[
            `Máximo ${POLITICA_RECOMPENSA.maxReportesPorVentana} reportes por hora desde la misma cuenta.`,
            `Una misma cuenta espera ${POLITICA_RECOMPENSA.esperaMismaZonaMs / 60000} minutos para volver a reportar en la misma zona.`,
            `Un vecino solo puede confirmar un aviso si esta a menos de ${POLITICA_RECOMPENSA.radioCorroboracionM} m del hecho.`,
          ].map((linea) => (
            <li key={linea} className="flex gap-2 text-xs leading-relaxed text-suave">
              <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-tenue" />
              {linea}
            </li>
          ))}
        </ul>
        <p className="mt-2 text-xs leading-relaxed text-tenue">
          Un adversario con varios dispositivos todavía puede crear avisos falsos: estos límites lo
          frenan, no lo impiden.
        </p>
      </section>

      <section>
        <h2 className="etiqueta-seccion mb-2">Tus reportes ({misReportes.length})</h2>
        {cargando ? (
          <p className="py-6 text-center text-sm text-tenue">Cargando…</p>
        ) : misReportes.length === 0 ? (
          <Aviso tono="info" icono="reportar">
            Todavía no has publicado nada. Tus avisos se guardan en este teléfono.
          </Aviso>
        ) : (
          <div className="space-y-2">
            {misReportes.map((r) => (
              <TarjetaReporte key={r.id} reporte={r} onClick={() => setDetalle(r)} />
            ))}
          </div>
        )}
      </section>

      {/* Solo con datos de demostración encendidos: sin ellos no hay red de ejemplo que sembrar. */}
      {CONFIG.datosDemo ? (
        <section>
          <h2 className="etiqueta-seccion mb-2">Demo</h2>
          <button
            type="button"
            onClick={() => void manejarReinicio()}
            disabled={reiniciando}
            className="toque w-full rounded-xl border border-borde bg-superficie-alta py-3 text-sm font-medium text-suave disabled:opacity-50"
          >
            {reiniciando ? "Reiniciando…" : "Reiniciar datos de demostración"}
          </button>
          <p className="mt-2 text-xs leading-relaxed text-tenue">
            Borra los reportes de este dispositivo y vuelve a sembrar la red de ejemplo. Útil antes
            de presentar.
          </p>
        </section>
      ) : null}

      <section>
        <h2 className="etiqueta-seccion mb-2">Tus datos</h2>
        <BorrarDatosLocales />
        <p className="mt-2 text-xs leading-relaxed text-tenue">
          Tus reportes y tu Círculo viven en este teléfono. Aquí los borras todos de una vez.{" "}
          <Link href="/privacidad" className="underline">
            Privacidad
          </Link>{" "}
          ·{" "}
          <Link href="/terminos" className="underline">
            Términos
          </Link>
        </p>
      </section>

      {detalle ? <HojaDetalle reporte={detalle} onCerrar={() => setDetalle(null)} /> : null}
    </div>
  );
}
