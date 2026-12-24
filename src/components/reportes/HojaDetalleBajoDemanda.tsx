"use client";

import { bajoDemanda } from "@/components/ui/bajoDemanda";
import { Boton, FilaBotones } from "@/components/ui/Boton";
import type { Reporte } from "@/lib/tipos";

/**
 * La hoja de detalle (Base UI) no viaja con la pantalla: se descarga al abrir el primer aviso. Si
 * esa descarga falla, el mapa y la lista siguen ahí y se dice qué pasó.
 */
export const HojaDetalle = bajoDemanda<{ reporte: Reporte; onCerrar: () => void }>(
  () => import("@/components/reportes/HojaDetalle").then((m) => m.HojaDetalle),
  {
    fallo: ({ onCerrar }, { reintentar, fallos }) => (
      <div
        role="alert"
        className="tarjeta fixed inset-x-4 bottom-24 z-[60] mx-auto max-w-md space-y-3 p-4 shadow-lg"
      >
        <p className="text-sm font-semibold text-texto">No pudimos abrir este aviso</p>
        <p className="text-xs leading-relaxed text-suave">
          {fallos > 1
            ? "Sigue sin abrir. Si tienes conexión, puede haber una versión nueva de la app: recarga la página."
            : "Revisa tu conexión y vuelve a intentar. El mapa y la lista siguen aquí."}
        </p>
        <FilaBotones>
          <Boton
            onClick={onCerrar}
            variante="secundario"
          >
            Cerrar
          </Boton>
          <Boton
            onClick={fallos > 1 ? () => window.location.reload() : reintentar}
          >
            {fallos > 1 ? "Recargar" : "Reintentar"}
          </Boton>
        </FilaBotones>
      </div>
    ),
  },
);
