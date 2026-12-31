"use client";

import { usePathname } from "next/navigation";
import { useApp } from "@/components/proveedores/AppProvider";
import { rutaExigeConsentimiento } from "@/lib/acceso";

/** Los Términos están tapando la pantalla. Lo que se dibuja fuera de ella, como la hoja de un aviso, espera. */
export function useEnTerminos(): boolean {
  const { faltaConsentimiento } = useApp();
  return rutaExigeConsentimiento(usePathname()) && faltaConsentimiento;
}
