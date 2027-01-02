import { useEffect, useRef } from "react";
import { mostrarFallo } from "@/lib/foco-aviso";

/**
 * El fallo de un botón que se apaga mientras espera: cuando ya se encendió, porque apagado no puede recibir el foco,
 * se trae el aviso a la vista y el foco vuelve al botón (V2-167). `error` es otro objeto en cada intento, aunque el
 * texto se repita. Con `seFue`, la persona ya deslizó mientras esperaba: no se la mueve.
 */
export function useFalloALaVista(error: { texto: string; seFue?: boolean } | null, ocupado: boolean) {
  const aviso = useRef<HTMLDivElement>(null);
  const boton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (error && !ocupado && aviso.current && boton.current) mostrarFallo(aviso.current, boton.current, document, !error.seFue);
  }, [error, ocupado]);
  return { aviso, boton };
}
