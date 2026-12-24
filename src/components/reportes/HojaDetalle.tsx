"use client";

/* eslint-disable @next/next/no-img-element */

import { useEffect, useRef, useState } from "react";
import { EstadoDelAviso } from "@/components/emergencia/EstadoDelAviso";
import { LlamarEmergencia } from "@/components/emergencia/LlamarEmergencia";
import { useApp } from "@/components/proveedores/AppProvider";
import { Icono } from "@/components/ui/Icono";
import { Aviso, Dato } from "@/components/ui/primitivos";
import { POLITICA_RECOMPENSA } from "@/lib/antisybil";
import { textoConfirmaciones } from "@/lib/confirmaciones";
import { obtenerCategoria } from "@/lib/categorias";
import { abreviarHash, formatearBytes, tiempoRelativo } from "@/lib/formato";
import { formatearCoordenada } from "@/lib/geo";
import type { Reporte } from "@/lib/tipos";

/**
 * Detalle de un reporte: que paso, su comprobante local y las confirmaciones de otros vecinos.
 * Si el aviso se envio a la red publica de pruebas antes de ADR-114, lo dice y enlaza el
 * explorador; los avisos nuevos nunca llegan a una cadena.
 */

export function HojaDetalle({ reporte, onCerrar }: { reporte: Reporte; onCerrar: () => void }) {
  const { identidad, corroborar } = useApp();
  /** Que destino se esta enviando, para que solo ESE boton lo diga. */
  /** Motivo por el que se rechazo la ultima corroboracion, para decirlo en pantalla. */
  const [rechazoCorroboracion, setRechazoCorroboracion] = useState<string | null>(null);
  const categoria = obtenerCategoria(reporte.categoria);

  const esMio =
    identidad !== null &&
    identidad.direccion.toLowerCase() === reporte.autorDireccion.toLowerCase();
  const yaCorrobore =
    identidad !== null &&
    reporte.corroboraciones.some((d) => d.toLowerCase() === identidad.direccion.toLowerCase());

  // onCerrar llega como arrow nueva en cada render de quien la monta, asi que se guarda
  // en un ref para que el listener no se vuelva a suscribir en cada render.
  const cerrarRef = useRef(onCerrar);
  cerrarRef.current = onCerrar;

  const hojaRef = useRef<HTMLDivElement | null>(null);
  const cerrarBotonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    // El foco entra a la hoja al abrirla, se queda dentro mientras esté abierta y vuelve a
    // donde estaba al cerrarla: con teclado o lector de pantalla no se sigue por la página
    // de atrás (V1-019).
    const previo = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    cerrarBotonRef.current?.focus();

    const alPulsar = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        cerrarRef.current();
        return;
      }
      if (e.key !== "Tab" || !hojaRef.current) return;
      const enfocables = Array.from(
        hojaRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), summary, input:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      );
      const primero = enfocables[0];
      const ultimo = enfocables[enfocables.length - 1];
      if (!primero || !ultimo) return;
      const actual = document.activeElement;
      if (e.shiftKey && (actual === primero || !hojaRef.current.contains(actual))) {
        e.preventDefault();
        ultimo.focus();
      } else if (!e.shiftKey && (actual === ultimo || !hojaRef.current.contains(actual))) {
        e.preventDefault();
        primero.focus();
      }
    };
    window.addEventListener("keydown", alPulsar);
    return () => {
      window.removeEventListener("keydown", alPulsar);
      previo?.focus();
    };
  }, []);

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-black/60"
      role="dialog"
      aria-modal="true"
      aria-label="Detalle del reporte"
      onClick={onCerrar}
    >
      <div
        ref={hojaRef}
        className="subir-hoja max-h-[85dvh] w-full max-w-lg overflow-y-auto overscroll-contain rounded-t-3xl border-t border-borde bg-superficie pb-8"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-borde bg-superficie px-4 pb-3 pt-3">
          <div className="flex min-w-0 items-start gap-2.5">
            <span
              className="grid h-9 w-9 shrink-0 place-items-center rounded-lg"
              style={{
                backgroundColor: `${categoria.color}1f`,
                color: categoria.color,
              }}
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
            ref={cerrarBotonRef}
            type="button"
            onClick={onCerrar}
            aria-label="Cerrar"
            className="toque -mr-2 -mt-1 grid place-items-center rounded-full text-tenue"
          >
            <Icono nombre="cerrar" className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-5 px-4 pt-4">
          <p className="text-sm leading-relaxed text-texto">{reporte.descripcion}</p>

          {reporte.evidencia?.miniatura ? (
            <img
              src={reporte.evidencia.miniatura}
              alt="Evidencia del reporte"
              className="w-full rounded-xl border border-borde object-cover"
            />
          ) : null}

          <section>
            {/* Los códigos del registro no le dicen nada a un vecino: quedan plegados (V1-004). */}
            <details className="tarjeta px-4 py-3">
              <summary className="toque flex cursor-pointer items-center text-sm font-medium text-texto">
                Datos del registro
              </summary>
              <div className="mt-2 divide-y divide-borde">
                <Dato etiqueta="Código del aviso" valor={abreviarHash(reporte.contentHash)} mono />
                <Dato
                  etiqueta="Ubicación redondeada"
                  valor={formatearCoordenada(reporte.coordenada)}
                  mono
                />
                {reporte.evidencia ? (
                  <Dato
                    etiqueta="Código de la foto"
                    valor={`${abreviarHash(reporte.evidencia.cid, 5)} · ${formatearBytes(reporte.evidencia.bytes)}`}
                    mono
                  />
                ) : null}
              </div>
            </details>
            {reporte.cadena && !reporte.cadena.simulado ? (
              <div className="mt-2 space-y-1">
                <p className="text-xs leading-relaxed text-suave">
                  Este aviso se envió a una red pública de pruebas (Arbitrum Sepolia) antes de esta
                  versión, y ahí no se puede borrar.
                </p>
                <a
                  href={reporte.cadena.urlExplorador}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="toque inline-flex items-center gap-1.5 text-xs text-info"
                >
                  Ver en el explorador
                  <Icono nombre="enlace" className="h-3.5 w-3.5" />
                </a>
              </div>
            ) : null}
          </section>

          <section>
            <h3 className="etiqueta-seccion mb-2">Confirmaciones</h3>
            <p className="mb-2 text-sm font-semibold text-texto">
              {textoConfirmaciones(reporte.corroboraciones.length)}
            </p>
            {esMio ? (
              <p className="text-xs text-tenue">
                Es tu reporte. La corroboración tiene que venir de otro vecino.
              </p>
            ) : yaCorrobore ? (
              <Aviso tono="exito" icono="check">
                Ya confirmaste este reporte.
              </Aviso>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    const veredicto = corroborar(reporte.id);
                    // Solo se guarda el rechazo: si sale bien, el reporte cambia y la
                    // rama de "ya confirmaste" toma el relevo sola.
                    setRechazoCorroboracion(veredicto.permitido ? null : veredicto.mensaje);
                  }}
                  className="toque flex w-full items-center justify-center gap-2 rounded-xl border border-marca/40 bg-marca/10 py-3 text-sm font-semibold text-marca transition active:scale-[0.99]"
                >
                  <Icono nombre="check" className="h-4 w-4" />
                  Yo también lo vi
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
                    {POLITICA_RECOMPENSA.radioCorroboracionM} m del hecho: así se sabe que estuvo
                    ahí.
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
            {reporte.escalamiento ? (
              <div className="mt-2">
                <EstadoDelAviso
                  folio={reporte.escalamiento.folio}
                  simulado={reporte.escalamiento.simulado}
                  aceptado={reporte.escalamiento.aceptado}
                  motivo={reporte.escalamiento.simulado ? undefined : reporte.escalamiento.mensaje}
                />
              </div>
            ) : null}
          </section>
        </div>
      </div>
    </div>
  );
}
