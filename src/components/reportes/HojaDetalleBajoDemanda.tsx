"use client";

import { useCallback, useState } from "react";
import { bajoDemanda } from "@/components/ui/bajoDemanda";
import { Boton, FilaBotones } from "@/components/ui/Boton";
import { BotonReintento } from "@/components/ui/BotonReintento";
import type { Reporte } from "@/lib/tipos";

interface PropsHoja {
  reporte: Reporte;
  abierta: boolean;
  onCerrar: () => void;
  alCerrarse: () => void;
}

/**
 * La hoja de detalle (Base UI) no viaja con la pantalla: se descarga al abrir el primer aviso. Si
 * esa descarga falla, el resto de la pantalla (Mapa o Cuenta) sigue ahí y se dice qué pasó.
 */
const HojaCargada = bajoDemanda<PropsHoja>(
  () => import("@/components/reportes/HojaDetalle").then((m) => m.HojaDetalle),
  {
    fallo: ({ onCerrar, alCerrarse }, { reintentar, fallos }) => (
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
        <FilaBotones>
          <Boton
            onClick={() => {
              onCerrar();
              alCerrarse();
            }}
            variante="secundario"
          >
            Cerrar
          </Boton>
          <BotonReintento fallos={fallos} reintentar={reintentar} />
        </FilaBotones>
      </div>
    ),
  },
);

/**
 * Se deja siempre montada y se abre con un `reporte`. Al cerrar, la pantalla ya queda libre
 * (`reporte` es null) y aquí se guarda el último solo hasta que la hoja termina de deslizarse: tocar
 * otro aviso mientras tanto la vuelve a subir con el nuevo.
 */
export function HojaDetalle({ reporte, onCerrar }: { reporte: Reporte | null; onCerrar: () => void }) {
  const [ultimo, setUltimo] = useState(reporte);
  if (reporte && reporte !== ultimo) setUltimo(reporte);
  const alCerrarse = useCallback(() => setUltimo(null), []);
  const visible = reporte ?? ultimo;
  if (!visible) return null;
  return (
    <HojaCargada
      reporte={visible}
      abierta={reporte !== null}
      onCerrar={onCerrar}
      alCerrarse={alCerrarse}
    />
  );
}
