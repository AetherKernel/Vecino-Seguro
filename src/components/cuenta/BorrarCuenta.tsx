"use client";

import { useEffect, useRef, useState } from "react";
import { useApp } from "@/components/proveedores/AppProvider";
import { useCirculo } from "@/components/proveedores/CirculoProvider";
import { Boton, FilaBotones } from "@/components/ui/Boton";
import { Aviso } from "@/components/ui/primitivos";
import { borrarDelTelefono, TELEFONO_SIN_BORRAR, terminarBorrado } from "@/lib/borrado-cuenta";
import { cerrarSesion } from "@/lib/cerrar-sesion";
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
export function BorrarCuenta({
  deshabilitado = false,
  alFallar,
}: {
  deshabilitado?: boolean;
  /** No terminó, pero algo pudo borrarse ya: quien muestra lo del teléfono tiene que volver a leerlo. */
  alFallar?: () => void;
}) {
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
          // Con sesión, los reportes y el Círculo de las otras cuentas del mismo teléfono se quedan.
          borrarLocales: () =>
            borrarDelTelefono({
              registro: crearAlmacenNavegador(),
              conSesion: cuenta !== null,
              propias: [identidad?.direccion, cargarIdentidadExistente()?.direccion],
              borrarTodo: (conservar) => borrarDatosLocales(undefined, conservar),
              olvidarMemoria: () => obtenerAdaptadorDeRegistro().olvidarMemoria?.(),
            }),
          cerrarSesion: cuenta ? () => cerrarSesion({ redirectTo: "/borrar-cuenta?listo=cuenta" }) : null,
          // Recarga completa: así ninguna pantalla vuelve a escribir lo recién borrado.
          irAListo: () => window.location.assign("/borrar-cuenta?listo=cuenta"),
        });
        if (fin === "listo") return;
        problema =
          fin === "sin_borrar"
            ? `${CONFIG.modoRegistro === "api" ? "Lo del servidor ya se borró. " : ""}${TELEFONO_SIN_BORRAR}`
            : "Borramos tus datos, pero no pudimos cerrar tu sesión. Revisa tu conexión y ciérrala desde Cuenta.";
      } else {
        problema = resultado.mensaje;
      }
    } catch {
      problema = "No pudimos terminar de borrar tu cuenta. Revisa tu conexión y vuelve a intentar.";
    }
    setBorrando(false);
    setConfirmando(false);
    setAviso({ ok: false, texto: problema });
    alFallar?.();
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
          <FilaBotones>
            <Boton
              ref={botonCancelar}
              onClick={() => setConfirmando(false)}
              disabled={borrando}
              variante="secundario"
            >
              Cancelar
            </Boton>
            <Boton
              onClick={() => void borrar()}
              cargando={borrando}
              variante="peligro"
            >
              {borrando ? "Borrando…" : "Sí, borrar mi cuenta"}
            </Boton>
          </FilaBotones>
        </>
      ) : (
        <Boton
          ref={botonOrigen}
          onClick={() => setConfirmando(true)}
          disabled={deshabilitado || identidad === null}
          variante="peligro"
          className="w-full"
        >
          Borrar mi cuenta
        </Boton>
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
