"use client";

import { Aviso } from "@/components/ui/primitivos";
import { useSesionSinComprobar } from "./useSesionSinComprobar";

/**
 * En todas las pantallas, porque quien compartía su ubicación puede estar en cualquiera. Ocupa su sitio
 * arriba en vez de flotar, para no tapar los teléfonos de emergencia, y se queda a la vista al bajar.
 */
export function AvisoSesion() {
  const sinComprobar = useSesionSinComprobar();

  // La región existe siempre: si naciera con el texto, algunos lectores de pantalla no lo leerían.
  return (
    <div role="alert" className="sticky top-0 z-40 lateral:pl-60">
      {sinComprobar ? (
        <div className="bg-fondo px-4 pb-2 pt-[calc(env(safe-area-inset-top,0px)+0.5rem)]">
          <Aviso tono="alerta" icono="alerta">
            No pudimos comprobar tu sesión. Si compartías tu ubicación, ahora no se está enviando.
          </Aviso>
        </div>
      ) : null}
    </div>
  );
}
