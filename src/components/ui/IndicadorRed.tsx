"use client";

import { useApp } from "@/components/proveedores/AppProvider";

/**
 * Chip que dice donde queda lo que el vecino publica: en la red de vecinos o solo en su
 * telefono. Vive en la cabecera porque es la primera pregunta de quien prueba la app.
 */
export function IndicadorRed() {
  const { registro } = useApp();

  return (
    <span
      title={registro.explicacion}
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium ${
        registro.simulado
          ? "border-ambar/40 bg-ambar/10 text-ambar"
          : "border-marca/40 bg-marca/10 text-marca"
      }`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {registro.simulado ? "Solo en tu telefono" : "Red de vecinos"}
    </span>
  );
}
