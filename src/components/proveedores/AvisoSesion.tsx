"use client";

import { Boton } from "@/components/ui/Boton";
import { Aviso } from "@/components/ui/primitivos";
import { useEstadoDeSesion } from "./useEstadoDeSesion";

/**
 * En todas las pantallas, porque quien compartía su ubicación puede estar en cualquiera. Ocupa su sitio
 * arriba en vez de flotar, para no tapar los teléfonos de emergencia, y se queda a la vista al bajar.
 *
 * Con la letra muy grande en una pantalla angosta y baja, pegado taparía casi todo (V2-074): si sus
 * 14.5rem de alto pasan del 60 % de la pantalla, `top` sale muy negativo y se va con lo demás al bajar.
 */
const PEGADO = "sticky top-[min(0px,calc((60dvh-14.5rem)*999))] min-[30rem]:top-0";

export function AvisoSesion({ conLogin }: { conLogin: boolean }) {
  const { estado, entendido } = useEstadoDeSesion(conLogin);

  // La región existe siempre: si naciera con el texto, algunos lectores de pantalla no lo leerían.
  return (
    <div role="alert" className={`${PEGADO} z-40 lateral:pl-60`}>
      {estado === "normal" ? null : (
        <div
          data-aviso-sesion
          className="bg-fondo px-4 pb-2 pt-[calc(env(safe-area-inset-top,0px)+0.5rem)]"
        >
          <Aviso tono="alerta" icono="alerta">
            {estado === "sin_comprobar" ? (
              "No pudimos comprobar tu sesión. Seguimos intentando; revisa tu conexión. Si compartías tu ubicación, ahora no se está enviando."
            ) : (
              <>
                <p>Tu sesión se cerró. Si compartías tu ubicación, entra de nuevo para seguir.</p>
                <Boton onClick={entendido} variante="texto">
                  Entendido
                </Boton>
              </>
            )}
          </Aviso>
        </div>
      )}
    </div>
  );
}
