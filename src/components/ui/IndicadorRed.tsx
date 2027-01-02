"use client";

import { useApp } from "@/components/proveedores/AppProvider";
import { useSinConexion } from "./useSinConexion";

/**
 * Chip que dice donde queda lo que el vecino publica: en la red de vecinos o solo en su
 * telefono. Vive en la cabecera porque es la primera pregunta de quien prueba la app.
 *
 * El verde se lee como «conectado»: sin red, o si la red de vecinos no contestó, se apaga, con las mismas señales
 * que usan el Mapa e Inicio para decirlo (V2-196).
 */
export function IndicadorRed() {
  const { registro, errorRed } = useApp();
  const sinConexion = useSinConexion();
  const fallo = registro.simulado ? null : sinConexion ? "Sin conexión" : errorRed ? "Sin respuesta" : null;

  return (
    <span
      title={fallo ? undefined : registro.explicacion}
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${
        registro.simulado || fallo
          ? "border-borde bg-superficie-alta text-suave"
          : "border-exito/40 bg-exito/10 text-exito"
      }`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {registro.simulado ? "Solo en tu teléfono" : (fallo ?? "Red de vecinos")}
    </span>
  );
}
