"use client";

import { signOut } from "next-auth/react";
import { useEffect, useRef, useState } from "react";
import { useApp } from "@/components/proveedores/AppProvider";
import { useCirculo } from "@/components/proveedores/CirculoProvider";
import { Aviso } from "@/components/ui/primitivos";
import { borrarDelTelefono, terminarBorrado } from "@/lib/borrado-cuenta";
import { CONFIG } from "@/lib/config";
import { borrarDatosLocales } from "@/lib/datos-locales";
import { cargarIdentidadExistente } from "@/lib/identidad";
import { textoConfirmarBorrado } from "@/lib/privacidad-datos";
import { obtenerAdaptadorDeRegistro } from "@/lib/registro";
import { crearAlmacenNavegador } from "@/lib/registro/local";

/**
 * "Borrar mi cuenta" (ADR-108): el mismo boton en Cuenta y en /borrar-cuenta. Pide
 * confirmacion, llama a DELETE /api/mis-datos y cierra la sesion.
 */
export function BorrarCuenta({ deshabilitado = false }: { deshabilitado?: boolean }) {
  const { borrarMisDatos, cuenta, identidad } = useApp();
  const { revocarTodo, vaciarCirculo } = useCirculo();
  const [confirmando, setConfirmando] = useState(false);
  const [borrando, setBorrando] = useState(false);
  const [aviso, setAviso] = useState<{ ok: boolean; texto: string } | null>(null);
  const botonOrigen = useRef<HTMLButtonElement | null>(null);
  const botonCancelar = useRef<HTMLButtonElement | null>(null);
  const huboPregunta = useRef(false);

  // El foco no se pierde: al preguntar va a «Cancelar» (lo seguro) y al cancelar vuelve al botón.
  useEffect(() => {
    if (confirmando) {
      huboPregunta.current = true;
      botonCancelar.current?.focus();
    } else if (huboPregunta.current) {
      huboPregunta.current = false;
      botonOrigen.current?.focus();
    }
  }, [confirmando]);

  const borrar = async () => {
    setBorrando(true);
    setAviso(null);
    let problema: string;
    try {
      const resultado = await borrarMisDatos();
      if (resultado.ok) {
        const fin = await terminarBorrado({
          revocarVinculos: revocarTodo,
          vaciarCirculo,
          // Se va todo lo que la app guardó en este teléfono: alias, clave, Círculo y estilo (V2-001).
          // Con sesión, los reportes de las otras cuentas del mismo teléfono se quedan.
          borrarLocales: () =>
            borrarDelTelefono({
              registro: crearAlmacenNavegador(),
              conSesion: cuenta !== null,
              propias: [identidad?.direccion, cargarIdentidadExistente()?.direccion],
              borrarTodo: () => borrarDatosLocales(),
              olvidarMemoria: () => obtenerAdaptadorDeRegistro().olvidarMemoria?.(),
            }),
          cerrarSesion: cuenta ? () => signOut({ redirectTo: "/borrar-cuenta?listo=1" }) : null,
          // Recarga completa: así ninguna pantalla vuelve a escribir lo recién borrado.
          irAListo: () => window.location.assign("/borrar-cuenta?listo=1"),
        });
        if (fin === "listo") return;
        problema =
          "Borramos tus datos, pero no pudimos cerrar tu sesión. Revisa tu conexión y ciérrala desde Cuenta.";
      } else {
        problema = resultado.mensaje;
      }
    } catch {
      problema = "No pudimos terminar de borrar tu cuenta. Revisa tu conexión y vuelve a intentar.";
    }
    setBorrando(false);
    setConfirmando(false);
    setAviso({ ok: false, texto: problema });
  };

  return (
    <div className="space-y-3">
      {confirmando ? (
        <>
          <div role="alert">
            <Aviso tono="alerta" icono="alerta">
              {textoConfirmarBorrado(CONFIG.modoRegistro === "api")}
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
              className="toque rounded-xl bg-emergencia py-3 text-sm font-semibold text-sobre-emergencia disabled:opacity-50"
            >
              {borrando ? "Borrando…" : "Sí, borrar mi cuenta"}
            </button>
          </div>
        </>
      ) : (
        <button
          ref={botonOrigen}
          type="button"
          onClick={() => setConfirmando(true)}
          disabled={deshabilitado || identidad === null}
          className="toque w-full rounded-xl border border-alerta/40 bg-alerta/10 py-3 text-sm font-semibold text-alerta disabled:opacity-50"
        >
          Borrar mi cuenta
        </button>
      )}

      {aviso ? (
        <div role={aviso.ok ? "status" : "alert"}>
          <Aviso tono={aviso.ok ? "exito" : "alerta"} icono={aviso.ok ? "check" : "alerta"}>
            {aviso.texto}
          </Aviso>
        </div>
      ) : null}
    </div>
  );
}
