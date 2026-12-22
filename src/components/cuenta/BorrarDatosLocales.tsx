"use client";

import { signOut } from "next-auth/react";
import { useState } from "react";
import { useApp } from "@/components/proveedores/AppProvider";
import { Aviso } from "@/components/ui/primitivos";
import { borrarDatosLocales } from "@/lib/datos-locales";

/**
 * "Borrar mis datos de este teléfono": quita reportes, Círculo, alias y avisos guardados
 * aquí, cierra la sesión si había una y vuelve al inicio. No hay un servidor con una copia
 * de los reportes (viven en el teléfono); los sobres del Círculo caducan solos en minutos.
 * La cuenta de Google no se toca.
 */
export function BorrarDatosLocales() {
  const { cuenta } = useApp();
  const [confirmando, setConfirmando] = useState(false);
  const [borrando, setBorrando] = useState(false);
  const [fallo, setFallo] = useState(false);

  const borrar = async () => {
    setBorrando(true);
    setFallo(false);
    if (!borrarDatosLocales()) {
      setBorrando(false);
      setFallo(true);
      return;
    }
    if (cuenta) {
      await signOut({ redirectTo: "/borrar-cuenta?listo=1" });
      return;
    }
    window.location.assign("/borrar-cuenta?listo=1");
  };

  if (!confirmando) {
    return (
      <button
        type="button"
        onClick={() => setConfirmando(true)}
        className="toque w-full rounded-xl border border-alerta/40 bg-alerta/10 py-3 text-sm font-semibold text-alerta"
      >
        Borrar mis datos de este teléfono
      </button>
    );
  }

  return (
    <div className="space-y-3">
      <Aviso tono="alerta" icono="alerta">
        Se borran tus reportes, tu Círculo, tu alias y lo que la app recuerda en este teléfono.
        No se puede deshacer. Tu cuenta de Google no se toca.
      </Aviso>
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setConfirmando(false)}
          disabled={borrando}
          className="toque rounded-xl border border-borde bg-superficie-alta py-3 text-sm font-medium text-suave disabled:opacity-50"
        >
          Cancelar
        </button>
        <button
          type="button"
          onClick={() => void borrar()}
          disabled={borrando}
          className="toque rounded-xl bg-alerta-solida py-3 text-sm font-semibold text-white disabled:opacity-50"
        >
          {borrando ? "Borrando…" : "Sí, borrar"}
        </button>
      </div>
      {fallo ? (
        <div role="alert">
          <Aviso tono="alerta" icono="alerta">
            Tu navegador no nos dejó borrar. Borra los datos del sitio desde los ajustes del
            navegador.
          </Aviso>
        </div>
      ) : null}
    </div>
  );
}
