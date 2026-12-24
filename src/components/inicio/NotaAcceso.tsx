"use client";

import { useGoogleDisponible } from "@/components/proveedores/SesionProvider";

/** «Entras con Google» solo donde se puede entrar con Google (V2-044). */
export function NotaAcceso() {
  if (!useGoogleDisponible()) return null;
  return <p className="mt-2 text-center text-xs text-tenue">Entras con Google.</p>;
}
