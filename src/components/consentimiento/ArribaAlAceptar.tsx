"use client";

import { useLayoutEffect, useRef } from "react";
import { useApp } from "@/components/proveedores/AppProvider";

/**
 * Al aceptar los términos vuelve la app con la página tan abajo como estaba el botón «Aceptar»: Reportar y
 * el Mapa aparecían a la mitad, sin el título ni los números (V2-151). Va fuera de la puerta de Términos.
 */
export function ArribaAlAceptar() {
  const { faltaConsentimiento } = useApp();
  const faltaba = useRef(faltaConsentimiento);

  useLayoutEffect(() => {
    if (faltaba.current && !faltaConsentimiento) window.scrollTo({ top: 0, behavior: "instant" });
    faltaba.current = faltaConsentimiento;
  }, [faltaConsentimiento]);

  return null;
}
