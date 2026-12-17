"use client";

import { useState } from "react";
import { useApp } from "@/components/proveedores/AppProvider";
import { AccesoGoogle } from "@/components/cuenta/AccesoGoogle";
import { RevelacionSelectiva } from "@/components/cuenta/RevelacionSelectiva";
import { HojaDetalle } from "@/components/reportes/HojaDetalle";
import { TarjetaReporte } from "@/components/reportes/TarjetaReporte";
import { Icono } from "@/components/ui/Icono";
import { Aviso, Dato, EtiquetaSimulado } from "@/components/ui/primitivos";
import { describirPolitica, POLITICA_RECOMPENSA } from "@/lib/antisybil";
import { archivoDeMisDatos } from "@/lib/mis-datos";
import type { Reporte } from "@/lib/tipos";

/**
 * Cuenta: quien eres para la red, cuantos puntos de prueba llevas, por que reglas, y
 * lo que puedes hacer con tus datos (derechos ARCO, Ley 29733).
 */
export function PanelCuenta() {
  const {
    identidad,
    cuenta,
    misReportes,
    saldo,
    saldoPendiente,
    registro,
    reiniciarDemo,
    descargarMisDatos,
    borrarMisDatos,
    cargando,
  } = useApp();
  const [detalle, setDetalle] = useState<Reporte | null>(null);
  const [reiniciando, setReiniciando] = useState(false);
  const [descargando, setDescargando] = useState(false);
  const [confirmandoBorrado, setConfirmandoBorrado] = useState(false);
  const [borrando, setBorrando] = useState(false);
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
    URL.revokeObjectURL(url);
    setAvisoDatos({ ok: true, texto: "Listo, se descargo el archivo con tus datos." });
  };

  const manejarBorrado = async () => {
    setBorrando(true);
    setAvisoDatos(null);
    const resultado = await borrarMisDatos();
    setBorrando(false);
    setConfirmandoBorrado(false);
    setAvisoDatos({ ok: resultado.ok, texto: resultado.mensaje });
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
              <p className="text-base font-semibold text-texto">
                {identidad?.seudonimo ?? "…"}
              </p>
              <p className="text-[11px] text-tenue">Tu alias publico</p>
            </div>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-suave">
            {cuenta
              ? "Este es tu alias publico y es lo unico que ve la red. Se deriva de tu cuenta, asi que entrar desde otro telefono te devuelve el mismo."
              : "Este es tu alias publico y es lo unico que ve la red. Se creo solo en este dispositivo: no tuviste que registrarte."}
          </p>
        </div>
      </section>

      <AccesoGoogle />

      <section>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="etiqueta-seccion">Puntos de prueba</h2>
          <EtiquetaSimulado titulo="Puntos de demostracion: todavia no valen nada" />
        </div>
        <div className="tarjeta p-4">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-3xl font-semibold tabular-nums text-marca">{saldo}</p>
              <p className="text-xs text-tenue">{POLITICA_RECOMPENSA.simbolo} disponibles</p>
            </div>
            <div className="text-right">
              <p className="text-xl font-semibold tabular-nums text-suave">{saldoPendiente}</p>
              <p className="text-xs text-tenue">pendientes de corroborar</p>
            </div>
          </div>
          <div className="mt-4 divide-y divide-borde border-t border-borde pt-1">
            <Dato etiqueta="Reportes publicados" valor={misReportes.length} />
          </div>
          <p className="mt-2 text-[11px] leading-relaxed text-tenue">
            Son puntos de prueba: la aplicacion aun esta en demo y todavia no se pueden canjear
            por nada.
          </p>
        </div>
      </section>

      <section>
        <h2 className="etiqueta-seccion mb-2">Por que ese monto</h2>
        <ul className="tarjeta space-y-2 p-4">
          {describirPolitica().map((linea) => (
            <li key={linea} className="flex gap-2 text-xs leading-relaxed text-suave">
              <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-tenue" />
              {linea}
            </li>
          ))}
        </ul>
        <p className="mt-2 text-[11px] leading-relaxed text-tenue">
          Estas reglas las aplica el servidor y tienen pruebas automaticas. El limite conocido:
          alguien con varios dispositivos todavia puede juntar puntos de mas.
        </p>
      </section>

      <RevelacionSelectiva />

      <section>
        <h2 className="etiqueta-seccion mb-2">Tus reportes ({misReportes.length})</h2>
        {cargando ? (
          <p className="py-6 text-center text-sm text-tenue">Cargando…</p>
        ) : misReportes.length === 0 ? (
          <Aviso tono="info" icono="reportar">
            Todavia no has publicado nada. Cuando lo hagas, lo veras aqui y podras borrarlo cuando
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

      {registro.ofreceDerechosArco ? (
        <section>
          <h2 className="etiqueta-seccion mb-2">Tus datos</h2>
          <div className="tarjeta space-y-3 p-4">
            <p className="text-xs leading-relaxed text-suave">
              Tienes derecho a saber que guardamos de ti y a que lo borremos (Ley 29733). Guardamos
              tu alias, tus reportes con la ubicacion aproximada y las confirmaciones que hiciste.
            </p>

            <button
              type="button"
              onClick={() => void manejarDescarga()}
              disabled={descargando || borrando}
              className="toque w-full rounded-xl border border-borde bg-superficie-alta py-3 text-sm font-medium text-texto disabled:opacity-50"
            >
              {descargando ? "Preparando…" : "Descargar mis datos"}
            </button>

            {confirmandoBorrado ? (
              <div className="space-y-3">
                <Aviso tono="alerta" icono="alerta">
                  Vas a borrar todos tus reportes y tus confirmaciones. Desaparecen de verdad y no
                  se pueden recuperar. Tu alias seguira existiendo, pero sin nada publicado.
                </Aviso>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmandoBorrado(false)}
                    disabled={borrando}
                    className="toque rounded-xl border border-borde bg-superficie-alta py-3 text-sm font-medium text-suave disabled:opacity-50"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={() => void manejarBorrado()}
                    disabled={borrando}
                    className="toque rounded-xl bg-alerta py-3 text-sm font-semibold text-white disabled:opacity-50"
                  >
                    {borrando ? "Borrando…" : "Si, borrar todo"}
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmandoBorrado(true)}
                disabled={descargando}
                className="toque w-full rounded-xl border border-alerta/40 bg-alerta/10 py-3 text-sm font-semibold text-alerta disabled:opacity-50"
              >
                Borrar mis datos
              </button>
            )}

            {avisoDatos ? (
              <div role={avisoDatos.ok ? "status" : "alert"}>
                <Aviso tono={avisoDatos.ok ? "exito" : "alerta"} icono={avisoDatos.ok ? "check" : "alerta"}>
                  {avisoDatos.texto}
                </Aviso>
              </div>
            ) : null}
          </div>
        </section>
      ) : null}

      {registro.puedeReiniciarDemo ? (
        <section>
          <h2 className="etiqueta-seccion mb-2">Demo</h2>
          <button
            type="button"
            onClick={() => void manejarReinicio()}
            disabled={reiniciando}
            className="toque w-full rounded-xl border border-borde bg-superficie-alta py-3 text-sm font-medium text-suave disabled:opacity-50"
          >
            {reiniciando ? "Reiniciando…" : "Reiniciar datos de demostracion"}
          </button>
          <p className="mt-2 text-[11px] leading-relaxed text-tenue">
            Borra los reportes de este dispositivo y vuelve a sembrar la red de ejemplo. Util antes
            de presentar.
          </p>
        </section>
      ) : null}

      {detalle ? <HojaDetalle reporte={detalle} onCerrar={() => setDetalle(null)} /> : null}
    </div>
  );
}
