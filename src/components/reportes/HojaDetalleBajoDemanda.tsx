"use client";

import { bajoDemanda } from "@/components/ui/bajoDemanda";
import { BotonReintento } from "@/components/ui/BotonReintento";
import type { Reporte } from "@/lib/tipos";

/**
 * La hoja de detalle (Base UI) no viaja con la pantalla: se descarga al abrir el primer aviso. Si
 * esa descarga falla, el resto de la pantalla (Mapa o Cuenta) sigue ahí y se dice qué pasó.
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
            : "Revisa tu conexión y vuelve a intentar. Lo demás de esta pantalla sigue aquí."}
        </p>
        {/* `flex-auto` y no `flex-1`: con letra grande el que no cabe baja de renglón (V2-046). */}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onCerrar}
            className="toque flex-auto rounded-xl border border-borde bg-superficie-alta px-3 text-sm font-medium text-suave"
          >
            Cerrar
          </button>
          <BotonReintento
            fallos={fallos}
            reintentar={reintentar}
            className="toque flex-auto rounded-xl bg-marca px-3 text-sm font-semibold text-sobre-marca"
          />
        </div>
      </div>
    ),
  },
);
