import { useEffect, useRef } from "react";
import { mostrarFallo } from "@/lib/foco-aviso";

/**
 * El fallo de un botón que se apaga mientras espera: cuando ya se encendió, porque apagado no puede recibir el foco,
 * se trae el aviso a la vista y el foco vuelve al botón (V2-167). `error` es otro objeto en cada intento, aunque el
 * texto se repita.
 */
export function useFalloALaVista(error: { texto: string } | null, ocupado: boolean) {
  const aviso = useRef<HTMLDivElement>(null);
  const boton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (error && !ocupado && aviso.current && boton.current) mostrarFallo(aviso.current, boton.current, document);
  }, [error, ocupado]);
  return { aviso, boton };
}
