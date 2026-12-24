"use client";

import { useState } from "react";
import { useCirculo } from "@/components/proveedores/CirculoProvider";
import { BotonConfirmar } from "@/components/ui/BotonConfirmar";
import { Aviso } from "@/components/ui/primitivos";
import { borrarDelTelefono, TELEFONO_SIN_BORRAR, terminarBorrado } from "@/lib/borrado-cuenta";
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
  const [estado, setEstado] = useState<"quieto" | "borrando" | "sin_borrar">("quieto");

  const borrar = async () => {
    setEstado("borrando");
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
      irAListo: () => window.location.assign("/borrar-cuenta?listo=1"),
    });
    if (fin === "sin_borrar") setEstado("sin_borrar");
  };

  if (estado === "borrando") {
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
        className="toque w-full rounded-xl border border-alerta/40 px-3 text-sm font-medium text-alerta"
      />
      {estado === "sin_borrar" ? (
        <div role="alert">
          <Aviso tono="alerta" icono="alerta">
            {TELEFONO_SIN_BORRAR}
          </Aviso>
        </div>
      ) : null}
    </div>
  );
}
