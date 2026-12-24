"use client";

import { useState } from "react";
import { useApp } from "@/components/proveedores/AppProvider";
import { AccesoGoogle } from "@/components/cuenta/AccesoGoogle";
import { BorrarCuenta } from "@/components/cuenta/BorrarCuenta";
import { PreferenciasAvisos } from "@/components/cuenta/PreferenciasAvisos";
import { RevelacionSelectiva } from "@/components/cuenta/RevelacionSelectiva";
import { AvisosBreves } from "@/components/ui/AvisosBreves";
import { SelectorEstilos } from "@/components/cuenta/SelectorEstilos";
import dynamic from "next/dynamic";
import type { HojaDetalle as TipoHojaDetalle } from "@/components/reportes/HojaDetalle";
import { TarjetaReporte } from "@/components/reportes/TarjetaReporte";
import { Icono } from "@/components/ui/Icono";
import { Aviso, Dato } from "@/components/ui/primitivos";
import { describirPolitica } from "@/lib/antisybil";
import { CONFIG } from "@/lib/config";
import { archivoDeMisDatos } from "@/lib/mis-datos";
import type { Reporte } from "@/lib/tipos";

/**
 * Cuenta: quien eres para la red, cuanto te han confirmado, con que reglas, y lo que
 * puedes hacer con tus datos (derechos ARCO, Ley 29733).
 */
/**
 * Lo que solo explica la app a un jurado, no a un vecino («Revelación selectiva» con firmas
 * simuladas y la nota sobre pruebas automáticas). Está apagado en la vista de vecinos; los
 * componentes siguen en el repositorio y se encienden cambiando esta constante.
 */
const VER_PARA_JURADO = false;

// La hoja de detalle (Base UI) se descarga al abrir un reporte.
const HojaDetalle = dynamic(
  () => import("@/components/reportes/HojaDetalle").then((m) => m.HojaDetalle),
  { ssr: false },
) as typeof TipoHojaDetalle;

/** Los avisos breves (Base UI) solo existen en Cuenta: el resto de la app no los descarga. */
export function PanelCuenta() {
  return (
    <AvisosBreves>
      <ContenidoCuenta />
    </AvisosBreves>
  );
}

function ContenidoCuenta() {
  const { identidad, cuenta, misReportes, registro, reiniciarDemo, descargarMisDatos, cargando } =
    useApp();
  const [detalle, setDetalle] = useState<Reporte | null>(null);
  const [reiniciando, setReiniciando] = useState(false);
  const [descargando, setDescargando] = useState(false);
  /** Resultado de la ultima accion sobre los datos, para decirlo en pantalla. */
  const [avisoDatos, setAvisoDatos] = useState<{ ok: boolean; texto: string } | null>(null);

  const manejarReinicio = async () => {
    setReiniciando(true);
    await reiniciarDemo();
    setReiniciando(false);
  };

  const manejarDescarga = async () => {
    setDescargando(true);
    setAvisoDatos(null);
    const resultado = await descargarMisDatos();
    setDescargando(false);
    if (!resultado.ok) {
      setAvisoDatos({ ok: false, texto: resultado.mensaje });
      return;
    }

    const archivo = archivoDeMisDatos(resultado.datos, Date.now());
    const url = URL.createObjectURL(new Blob([archivo.contenido], { type: archivo.tipo }));
    const enlace = document.createElement("a");
    enlace.href = url;
    enlace.download = archivo.nombre;
    enlace.click();
    // Algunos navegadores leen el archivo despues del clic: se libera un momento despues.
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setAvisoDatos({ ok: true, texto: "Listo, se descargó el archivo con tus datos." });
  };

  return (
    <div className="space-y-6 px-4">
      <section>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="etiqueta-seccion">Tu identidad en la red</h2>
        </div>
        <div className="tarjeta p-4">
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-superficie-alta text-marca">
              <Icono nombre="cuenta" className="h-6 w-6" />
            </span>
            <div className="min-w-0">
              <p className="text-base font-semibold text-texto">{identidad?.seudonimo ?? "…"}</p>
              <p className="text-xs text-tenue">Tu alias público</p>
            </div>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-suave">
            {cuenta
              ? "Este es tu alias público y es lo único que ve la red. Se deriva de tu cuenta, así que entrar desde otro teléfono te devuelve el mismo."
              : "Este es tu alias público y es lo único que ve la red. Se creó solo en este dispositivo: no tuviste que registrarte."}
          </p>
        </div>
      </section>

      <AccesoGoogle />

      <section>
        <h2 className="etiqueta-seccion mb-2">Tu actividad</h2>
        <div className="tarjeta divide-y divide-borde px-4 py-1">
          <Dato etiqueta="Reportes publicados" valor={misReportes.length} />
          <Dato
            etiqueta="Confirmaciones de otros vecinos"
            valor={misReportes.reduce((total, r) => total + r.corroboraciones, 0)}
          />
        </div>
      </section>

      <SelectorEstilos />

      <section>
        <h2 className="etiqueta-seccion mb-2">Reglas de la red</h2>
        <ul className="tarjeta space-y-2 p-4">
          {describirPolitica().map((linea) => (
            <li key={linea} className="flex gap-2 text-xs leading-relaxed text-suave">
              <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-tenue" />
              {linea}
            </li>
          ))}
        </ul>
        {VER_PARA_JURADO ? (
          <p className="mt-2 text-xs leading-relaxed text-tenue">
            El servidor aplica estas mismas reglas y tienen pruebas automáticas. El límite conocido:
            alguien con varios dispositivos todavía puede confirmarse a sí mismo.
          </p>
        ) : null}
      </section>

      <PreferenciasAvisos />

      {VER_PARA_JURADO ? <RevelacionSelectiva /> : null}

      <section>
        <h2 className="etiqueta-seccion mb-2">Tus reportes ({misReportes.length})</h2>
        {cargando ? (
          <p className="py-6 text-center text-sm text-tenue">Cargando…</p>
        ) : misReportes.length === 0 ? (
          <Aviso tono="info" icono="reportar">
            Todavía no has publicado nada. Cuando lo hagas, lo verás aquí y podrás borrarlo cuando
            quieras.
          </Aviso>
        ) : (
          <div className="space-y-2">
            {misReportes.map((r) => (
              <TarjetaReporte key={r.id} reporte={r} onClick={() => setDetalle(r)} />
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="etiqueta-seccion mb-2">Tus datos</h2>
        <div className="tarjeta space-y-3 p-4">
          <p className="text-xs leading-relaxed text-suave">
            Tienes derecho a saber qué guardamos de ti y a que lo borremos (Ley 29733): tu alias,
            tus reportes con la ubicación aproximada, tus confirmaciones, los avisos que reportaste
            y lo que aceptaste. {registro.explicacion}
          </p>

          <button
            type="button"
            onClick={() => void manejarDescarga()}
            disabled={descargando || identidad === null}
            className="toque w-full rounded-xl border border-borde bg-superficie-alta py-3 text-sm font-medium text-texto disabled:opacity-50"
          >
            {descargando ? "Preparando…" : "Descargar mis datos"}
          </button>

          {avisoDatos ? (
            <div role={avisoDatos.ok ? "status" : "alert"}>
              <Aviso
                tono={avisoDatos.ok ? "exito" : "alerta"}
                icono={avisoDatos.ok ? "check" : "alerta"}
              >
                {avisoDatos.texto}
              </Aviso>
            </div>
          ) : null}

          <BorrarCuenta deshabilitado={descargando} />
        </div>
      </section>

      {/* Solo con datos de demostración: sin ellos un toque no puede borrar los reportes (V2-002). */}
      {registro.puedeReiniciarDemo && CONFIG.datosDemo ? (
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

      {detalle ? <HojaDetalle reporte={detalle} onCerrar={() => setDetalle(null)} /> : null}
    </div>
  );
}
