"use client";

import { useSyncExternalStore } from "react";
import { plataformaDe } from "@/lib/instalacion";

const sinCambios = () => () => {};
const enAndroid = () => plataformaDe(navigator.userAgent, navigator.maxTouchPoints > 1) === "android";

/**
 * Cómo revisar las alertas de sismo que Android ya trae. Vecino Seguro no detecta sismos ni avisa antes
 * (ADR-019): el aviso solo enseña a usar lo que el teléfono tiene, y en los demás aparatos no sale.
 * Ruta de Ajustes según la ayuda de Android (support.google.com/android/answer/9319337).
 */
export function AlertasDeAndroid() {
  const android = useSyncExternalStore(sinCambios, enAndroid, () => false);
  if (!android) return null;

  return (
    <details className="rounded-2xl border border-borde bg-superficie">
      <summary className="min-h-11 cursor-pointer px-4 py-3 text-base font-medium leading-snug text-texto">
        Activa las alertas de sismo de tu Android
      </summary>
      <div className="desplegado space-y-2 px-4 pb-4 text-base leading-relaxed text-suave">
        <p>Google puede avisarte unos segundos antes de que llegue la sacudida.</p>
        <p>
          Entra en <strong className="font-medium text-texto">Ajustes → Seguridad y emergencia → Alertas de terremotos</strong>{" "}
          y revisa que estén activadas. Si no lo encuentras, busca «terremotos» dentro de Ajustes.
        </p>
        <p className="text-tenue">
          Necesitan internet y ubicación. No las envía Vecino Seguro y pueden no llegar: si tiembla, ponte a salvo sin
          esperar el aviso.
        </p>
      </div>
    </details>
  );
}
