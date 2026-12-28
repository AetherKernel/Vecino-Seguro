"use client";

import { getSession } from "next-auth/react";
import { useState } from "react";
import { useCirculo } from "@/components/proveedores/CirculoProvider";
import { BotonConfirmar } from "@/components/ui/BotonConfirmar";
import { Aviso } from "@/components/ui/primitivos";
import { useRecargaSegura } from "@/components/ui/useRecargaSegura";
import {
  borrarDelTelefono,
  haySesionAbierta,
  TELEFONO_SIN_BORRAR,
  terminarBorrado,
} from "@/lib/borrado-cuenta";
import { CONFIG } from "@/lib/config";
import { borrarDatosLocales } from "@/lib/datos-locales";
import { textoConfirmarBorradoTelefono } from "@/lib/privacidad-datos";
import { obtenerAdaptadorDeRegistro } from "@/lib/registro";
import { crearAlmacenNavegador } from "@/lib/registro/local";

/**
 * Borrar lo que la app guardó en este teléfono sin entrar con Google. No llama al servidor por los
 * avisos: sin sesión no sabe de quién son, y eso se dice antes de confirmar.
 */
export function BorrarSoloTelefono() {
  const { revocarTodo, vaciarCirculo } = useCirculo();
  const [borrando, setBorrando] = useState(false);
  const [problema, setProblema] = useState<string | null>(null);
  const { estado: recarga, recargar } = useRecargaSegura();

  const borrar = async () => {
    setBorrando(true);
    setProblema(null);
    try {
      if (await haySesionAbierta(getSession)) {
        // Al recargar, la app ve la sesión y en este lugar sale «Borrar mi cuenta».
        setProblema(
          "Hay una sesión de Google abierta. Recarga la página para borrar tu cuenta desde aquí.",
        );
        setBorrando(false);
        recargar();
        return;
      }
      const fin = await terminarBorrado({
        revocarVinculos: revocarTodo,
        vaciarCirculo,
        borrarLocales: () =>
          borrarDelTelefono({
            registro: crearAlmacenNavegador(),
            conSesion: false,
            propias: [],
            borrarTodo: () => borrarDatosLocales(),
            olvidarMemoria: () => obtenerAdaptadorDeRegistro().olvidarMemoria?.(),
          }),
        cerrarSesion: null,
        // Recarga completa: así ninguna pantalla vuelve a escribir lo recién borrado.
        irAListo: () => window.location.assign("/borrar-cuenta?listo=telefono"),
      });
      if (fin === "listo") return;
      setProblema(TELEFONO_SIN_BORRAR);
    } catch {
      setProblema("No pudimos terminar de borrar lo de este teléfono. Vuelve a intentar.");
    }
    setBorrando(false);
  };

  if (borrando || recarga === "probando") {
    return (
      <p role="status" className="text-sm text-suave">
        Borrando…
      </p>
    );
  }

  return (
    <div className="space-y-3">
      <BotonConfirmar
        etiqueta="Borrar solo lo de este teléfono"
        pregunta={textoConfirmarBorradoTelefono(CONFIG.modoRegistro === "api")}
        etiquetaConfirmar="Sí, borrar"
        onConfirmar={() => void borrar()}
        className="toque w-full rounded-xl border border-alerta px-3 text-sm font-medium text-alerta"
      />
      {problema ? (
        <div role="alert">
          <Aviso tono="alerta" icono="alerta">
            {problema}
          </Aviso>
        </div>
      ) : null}
    </div>
  );
}
