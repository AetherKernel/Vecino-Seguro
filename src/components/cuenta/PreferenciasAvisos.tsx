"use client";

import { useState } from "react";
import { useApp } from "@/components/proveedores/AppProvider";
import { Aviso, EtiquetaSimulado } from "@/components/ui/primitivos";
import { TEXTO_CORREO, TEXTO_NOTIFICACIONES } from "@/lib/textos-consentimiento";

/** Las dos casillas opcionales, para cambiarlas cuando se quiera (ADR-108). */
export function PreferenciasAvisos() {
  const { consentimiento, guardarConsentimiento, registro } = useApp();
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!consentimiento) return null;
  const { notificaciones, correoNovedades } = consentimiento;

  const cambiar = async (opciones: { notificaciones: boolean; correoNovedades: boolean }) => {
    setGuardando(true);
    setError(null);
    const resultado = await guardarConsentimiento(opciones);
    setGuardando(false);
    if (!resultado.ok) setError(resultado.mensaje);
  };

  return (
    <section>
      <div className="mb-2 flex items-center justify-between">
        <h2 className="etiqueta-seccion">Tus preferencias</h2>
        {registro.simulado ? (
          <EtiquetaSimulado titulo="Se guardan en este teléfono y aún no se envía ningún aviso" />
        ) : null}
      </div>
      <div className="tarjeta divide-y divide-borde px-4">
        <Interruptor
          texto={TEXTO_NOTIFICACIONES}
          activo={notificaciones}
          deshabilitado={guardando}
          onCambio={(v) => void cambiar({ notificaciones: v, correoNovedades })}
        />
        <Interruptor
          texto={TEXTO_CORREO}
          activo={correoNovedades}
          deshabilitado={guardando}
          onCambio={(v) => void cambiar({ notificaciones, correoNovedades: v })}
        />
      </div>
      <p className="mt-2 text-[11px] leading-relaxed text-tenue">
        Todavía no enviamos notificaciones ni correos: aquí queda lo que elegiste para cuando
        empecemos.
      </p>
      {error ? (
        <div role="alert" className="mt-2">
          <Aviso tono="alerta" icono="alerta">
            {error}
          </Aviso>
        </div>
      ) : null}
    </section>
  );
}

function Interruptor({
  texto,
  activo,
  deshabilitado,
  onCambio,
}: {
  texto: string;
  activo: boolean;
  deshabilitado: boolean;
  onCambio: (activo: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={activo}
      disabled={deshabilitado}
      onClick={() => onCambio(!activo)}
      className="toque flex w-full items-center justify-between gap-3 py-3 text-left disabled:opacity-60"
    >
      <span className="text-sm leading-relaxed text-texto">{texto}</span>
      <span
        aria-hidden
        className={`flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition ${
          activo ? "bg-marca" : "bg-borde"
        }`}
      >
        <span
          className={`h-5 w-5 rounded-full bg-white motion-safe:transition-transform duration-(--dur-media) ${
            activo ? "translate-x-5" : "translate-x-0"
          }`}
        />
      </span>
    </button>
  );
}
