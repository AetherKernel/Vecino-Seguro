"use client";

import { signOut } from "next-auth/react";
import { useEffect, useRef, useState } from "react";
import { useApp } from "@/components/proveedores/AppProvider";
import { Aviso } from "@/components/ui/primitivos";
import { borrarDatosLocales, hayDatosLocales } from "@/lib/datos-locales";

/**
 * "Borrar mis datos de este teléfono": quita reportes, Círculo, alias y avisos guardados
 * aquí, cierra la sesión si había una y vuelve al inicio. No hay un servidor con una copia
 * de los reportes (viven en el teléfono); los sobres del Círculo se borran solos en menos de 15 minutos.
 * La cuenta de Google no se toca.
 */
export function BorrarDatosLocales() {
  const { cuenta } = useApp();
  const [confirmando, setConfirmando] = useState(false);
  const [borrando, setBorrando] = useState(false);
  const [fallo, setFallo] = useState(false);
  const [sesionAbierta, setSesionAbierta] = useState(false);
  // `null` hasta mirar (o si el navegador no deja): ahí el botón queda disponible, sin afirmar nada.
  const [hayDatos, setHayDatos] = useState<boolean | null>(null);
  const botonOrigen = useRef<HTMLButtonElement | null>(null);
  const botonCancelar = useRef<HTMLButtonElement | null>(null);
  const huboPregunta = useRef(false);

  // El foco no se pierde: al preguntar va a «Cancelar» (lo seguro) y al cancelar vuelve al botón (V1-043).
  useEffect(() => {
    if (confirmando) {
      huboPregunta.current = true;
      botonCancelar.current?.focus();
    } else if (huboPregunta.current) {
      huboPregunta.current = false;
      botonOrigen.current?.focus();
    }
  }, [confirmando]);

  // Al cargar la pantalla de una vez (recarga, enlace compartido) se mira qué hay en el teléfono sin
  // crear nada: si no hay nada, se dice, en vez de ofrecer un botón que no haría nada (V2-030).
  useEffect(() => {
    setHayDatos(hayDatosLocales());
  }, []);

  const borrar = async () => {
    setBorrando(true);
    setFallo(false);
    if (!borrarDatosLocales()) {
      setBorrando(false);
      setFallo(true);
      return;
    }
    if (cuenta) {
      try {
        await signOut({ redirectTo: "/borrar-cuenta?listo=1" });
      } catch {
        // Sin internet no se puede cerrar la sesión: lo del teléfono ya se borró, y se dice.
        setBorrando(false);
        setSesionAbierta(true);
      }
      return;
    }
    window.location.assign("/borrar-cuenta?listo=1");
  };

  if (hayDatos === false && !cuenta && !confirmando) {
    return (
      <div role="status">
        <Aviso tono="info" icono="check">
          No hay nada guardado por la app en este teléfono: no tienes reportes, Círculo ni nombre de
          usuario inventado que borrar. Si vuelves a usar la app, se crearán de nuevo.
        </Aviso>
      </div>
    );
  }

  if (!confirmando) {
    return (
      <button
        ref={botonOrigen}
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
      <div role="alert">
        <Aviso tono="alerta" icono="alerta">
          Se borran tus reportes, tu Círculo, tu nombre de usuario inventado y lo que la app recuerda
          en este teléfono. No se puede deshacer. Tu cuenta de Google no se toca.
        </Aviso>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <button
          ref={botonCancelar}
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
      {sesionAbierta ? (
        <div role="alert">
          <Aviso tono="alerta" icono="alerta">
            Borramos lo guardado en este teléfono, pero no pudimos cerrar tu sesión (¿sin
            internet?). Ciérrala desde Cuenta cuando vuelvas a tener conexión.
          </Aviso>
        </div>
      ) : null}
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
