"use client";

/* eslint-disable @next/next/no-img-element */

import { Drawer } from "@base-ui/react/drawer";
import { useState } from "react";
import { EstadoDelAviso } from "@/components/emergencia/EstadoDelAviso";
import { LlamarEmergencia } from "@/components/emergencia/LlamarEmergencia";
import { useApp } from "@/components/proveedores/AppProvider";
import { ReportarAviso } from "@/components/reportes/ReportarAviso";
import { Icono } from "@/components/ui/Icono";
import { Aviso, Dato, EtiquetaSimulado } from "@/components/ui/primitivos";
import { LIMITES_ANTISYBIL } from "@/lib/antisybil";
import { obtenerCategoria, tinte } from "@/lib/categorias";
import { abreviarHash, formatearBytes, tiempoRelativo } from "@/lib/formato";
import { formatearCoordenada } from "@/lib/geo";
import type { Reporte } from "@/lib/tipos";

/**
 * Detalle de un reporte: qué pasó, qué quedó registrado, quién lo confirmó y a quién llamar si es urgente.
 *
 * La sección "Registro" es deliberadamente explícita — es la diferencia entre este
 * producto y un grupo de WhatsApp: cada reporte tiene un número y un código propios.
 */

export function HojaDetalle({
  reporte: reporteInicial,
  onCerrar,
}: {
  reporte: Reporte;
  onCerrar: () => void;
}) {
  const { reportes, corroborar, borrarReporte } = useApp();
  // Quien abre la hoja pasa una copia; la version viva refleja lo que cambia aqui mismo
  // (una confirmación nueva).
  const reporte = reportes.find((r) => r.id === reporteInicial.id) ?? reporteInicial;
  const [confirmando, setConfirmando] = useState(false);
  const [corroborando, setCorroborando] = useState(false);
  const [borrando, setBorrando] = useState(false);
  const [errorBorrado, setErrorBorrado] = useState<string | null>(null);
  /** Motivo por el que se rechazo la ultima corroboracion, para decirlo en pantalla. */
  const [rechazoCorroboracion, setRechazoCorroboracion] = useState<string | null>(null);
  const categoria = obtenerCategoria(reporte.categoria);

  const esMio = reporte.esMio;
  const yaCorrobore = reporte.corroboradoPorMi;

  const manejarCorroborar = async () => {
    setCorroborando(true);
    const veredicto = await corroborar(reporte.id);
    setCorroborando(false);
    // Solo se guarda el rechazo: si sale bien, el reporte cambia y la rama de
    // "ya confirmaste" toma el relevo sola.
    setRechazoCorroboracion(veredicto.ok ? null : veredicto.mensaje);
  };

  const manejarBorrar = async () => {
    setBorrando(true);
    setErrorBorrado(null);
    const resultado = await borrarReporte(reporte.id);
    setBorrando(false);
    if (resultado.ok) onCerrar();
    else setErrorBorrado(resultado.mensaje);
  };

  return (
    // Base UI (ADR-120): foco atrapado, Escape, fondo que no se desplaza y la hoja se arrastra
    // hacia abajo para cerrarla. El contenido y las acciones son los de siempre.
    <Drawer.Root
      open
      onOpenChange={(abierta) => {
        if (!abierta) onCerrar();
      }}
    >
      <Drawer.Portal>
        <Drawer.Backdrop className="hoja-fondo" />
        <Drawer.Viewport className="fixed inset-0 z-[60] flex items-end justify-center">
          <Drawer.Popup
            aria-label="Detalle del reporte"
            className="hoja-popup max-h-[85dvh] w-full max-w-lg overflow-y-auto overscroll-contain rounded-t-3xl border-t border-borde bg-superficie pb-8 outline-none"
          >
            <Drawer.Content>
              <div aria-hidden="true" className="mx-auto mt-2 h-1 w-10 rounded-full bg-borde" />
              <div className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-borde bg-superficie px-4 pb-3 pt-3">
                <div className="flex min-w-0 items-start gap-2.5">
                  <span
                    className="grid h-9 w-9 shrink-0 place-items-center rounded-lg"
                    style={{ backgroundColor: tinte(categoria.color, 12), color: categoria.color }}
                  >
                    <Icono nombre={categoria.icono} className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="break-words text-sm font-semibold text-texto">{categoria.nombre}</p>
                    <p className="break-words text-xs text-tenue">
                      {reporte.zonaNombre} · {tiempoRelativo(reporte.creadoEn)}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onCerrar}
                  aria-label="Cerrar"
                  className="toque -mr-2 -mt-1 grid place-items-center rounded-full text-tenue"
                >
                  <Icono nombre="cerrar" className="h-5 w-5" />
                </button>
              </div>

              <div className="space-y-5 px-4 pt-4">
                {reporte.oculto ? (
                  <Aviso tono="alerta" icono="alerta">
                    En revisión: otros vecinos reportaron este aviso y nadie más lo ve mientras el
                    equipo lo revisa.
                  </Aviso>
                ) : null}

                {reporte.descripcion ? (
                  <p className="text-sm leading-relaxed text-texto">{reporte.descripcion}</p>
                ) : null}

                {reporte.evidencia?.miniatura ? (
                  <img
                    src={reporte.evidencia.miniatura}
                    alt="Evidencia del reporte"
                    className="w-full rounded-xl border border-borde object-cover"
                  />
                ) : null}

                <section>
                  {/* Los números del registro son para quien audita; el vecino no los necesita a la vista. */}
                  <details className="tarjeta">
                    <summary className="toque flex cursor-pointer flex-wrap items-center justify-between gap-x-2 gap-y-1 px-4 py-1 text-sm font-semibold text-texto">
                      <span>Datos del registro</span>
                      {reporte.registro.simulado ? (
                        <EtiquetaSimulado titulo="Se guardó solo en este teléfono: aún no se comparte con otros vecinos" />
                      ) : null}
                    </summary>
                    <div className="divide-y divide-borde border-t border-borde px-4 py-1">
                      <Dato etiqueta="Registro" valor={`n.° ${reporte.registro.secuencia}`} />
                      <Dato
                        etiqueta="Código del reporte"
                        valor={abreviarHash(reporte.contentHash)}
                        mono
                      />
                      <Dato
                        etiqueta="Ubicación aproximada"
                        valor={formatearCoordenada(reporte.coordenada)}
                        mono
                      />
                      {reporte.evidencia ? (
                        <Dato
                          etiqueta="Foto"
                          valor={
                            reporte.evidencia.bytes > 0
                              ? `Adjunta · ${formatearBytes(reporte.evidencia.bytes)}`
                              : "Adjunta"
                          }
                        />
                      ) : null}
                    </div>
                  </details>
                </section>

                <section>
                  <h3 className="etiqueta-seccion mb-2">
                    {reporte.corroboraciones === 0
                      ? "Sin confirmar todavía"
                      : reporte.corroboraciones === 1
                        ? "1 vecino lo confirmó"
                        : `${reporte.corroboraciones} vecinos lo confirmaron`}
                  </h3>
                  {esMio ? (
                    <p className="text-xs text-tenue">
                      Es tu reporte. La confirmación tiene que venir de otro vecino.
                    </p>
                  ) : yaCorrobore ? (
                    <Aviso tono="exito" icono="check">
                      Ya confirmaste este reporte.
                    </Aviso>
                  ) : (
                    <>
                      <button
                        type="button"
                        disabled={corroborando}
                        onClick={() => void manejarCorroborar()}
                        className="toque flex w-full items-center justify-center gap-2 rounded-xl border border-marca/40 bg-marca/10 py-3 text-sm font-semibold text-marca transition motion-safe:active:scale-[0.99] disabled:opacity-50"
                      >
                        <Icono nombre="check" className="h-4 w-4" />
                        {corroborando ? "Confirmando…" : "Yo también lo vi"}
                      </button>

                      {rechazoCorroboracion ? (
                        <div className="mt-2">
                          <Aviso tono="alerta" icono="ubicacion">
                            {rechazoCorroboracion}
                          </Aviso>
                        </div>
                      ) : (
                        <p className="mt-2 text-xs leading-relaxed text-tenue">
                          Solo puede confirmar quien esté a menos de{" "}
                          {LIMITES_ANTISYBIL.radioCorroboracionM} m del hecho. Así se sabe que de
                          verdad estuviste ahí.
                        </p>
                      )}
                    </>
                  )}
                </section>

                <section>
                  <h3 className="etiqueta-seccion mb-2">Si es urgente, llama</h3>
                  <div className="mb-2">
                    <LlamarEmergencia />
                  </div>
                  <p className="text-xs leading-relaxed text-tenue">
                    La app todavía no avisa a la policía ni al serenazgo por ti.
                  </p>
                  {/* Un aviso enviado antes de ADR-116 conserva su estado en el detalle. */}
                  {reporte.escalamiento ? (
                    <div className="mt-2">
                      <EstadoDelAviso
                        folio={reporte.escalamiento.folio}
                        simulado={reporte.escalamiento.simulado}
                        aceptado={reporte.escalamiento.aceptado}
                        motivo={
                          reporte.escalamiento.simulado ? undefined : reporte.escalamiento.mensaje
                        }
                      />
                    </div>
                  ) : null}
                </section>

                {esMio ? (
                  <section>
                    <h3 className="etiqueta-seccion mb-2">Tu reporte</h3>
                    {confirmando ? (
                      <div className="space-y-3">
                        <Aviso tono="alerta" icono="alerta">
                          Vas a borrar este reporte. Desaparece de verdad y no se puede deshacer.
                        </Aviso>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            disabled={borrando}
                            onClick={() => setConfirmando(false)}
                            className="toque rounded-xl border border-borde bg-superficie-alta py-3 text-sm font-medium text-suave disabled:opacity-50"
                          >
                            Cancelar
                          </button>
                          <button
                            type="button"
                            disabled={borrando}
                            onClick={() => void manejarBorrar()}
                            className="toque rounded-xl border border-alerta py-3 text-sm font-semibold text-alerta disabled:opacity-50"
                          >
                            {borrando ? "Borrando…" : "Sí, borrar"}
                          </button>
                        </div>
                        {errorBorrado ? (
                          <div role="alert">
                            <Aviso tono="alerta" icono="alerta">
                              {errorBorrado}
                            </Aviso>
                          </div>
                        ) : null}
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmando(true)}
                        className="toque w-full rounded-xl border border-borde bg-superficie-alta py-3 text-sm font-medium text-suave"
                      >
                        Borrar mi reporte
                      </button>
                    )}
                  </section>
                ) : (
                  <ReportarAviso key={reporte.id} idReporte={reporte.id} />
                )}
              </div>
            </Drawer.Content>
          </Drawer.Popup>
        </Drawer.Viewport>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
