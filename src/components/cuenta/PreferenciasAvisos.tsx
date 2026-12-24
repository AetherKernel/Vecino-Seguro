"use client";

import { useState } from "react";
import { useApp } from "@/components/proveedores/AppProvider";
import { Interruptor } from "@/components/ui/Interruptor";
import { Aviso, EtiquetaSimulado, Tarjeta, TituloSeccion } from "@/components/ui/primitivos";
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
      <TituloSeccion
        accion={
          registro.simulado ? (
            <EtiquetaSimulado titulo="Se guardan en este teléfono y aún no se envía ningún aviso" />
          ) : null
        }
      >
        Tus preferencias
      </TituloSeccion>
      <Tarjeta como="div" relleno="ninguno" className="divide-y divide-borde px-4">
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
      </Tarjeta>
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
