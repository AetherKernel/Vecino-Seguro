"use client";

import { useIsPresent } from "motion/react";
import { useRef, type CSSProperties, type RefObject } from "react";

/**
 * Lo que se va, dentro de `AnimatePresence`, deja libre su sitio y se funde donde estaba, sin que se pueda
 * leer ni enfocar. Es lo que hace `mode="popLayout"`, pero sin su hoja de estilos: agregar una obliga al
 * navegador a recalcular toda la pantalla. Va en un contenedor `relative` y ocupa todo su ancho.
 *
 * `inert` va aquí porque Motion no llega a ponerlo si `exit` aparece justo al salir, como en las listas.
 */
export function useAlSalir<T extends HTMLElement>(): {
  ref: RefObject<T | null>;
  style: CSSProperties | undefined;
  inert: boolean;
} {
  const sigue = useIsPresent();
  const ref = useRef<T>(null);
  const sitio = useRef<CSSProperties>(undefined);
  // Se mide al dibujar: en la página todavía está la lista de antes.
  if (sigue) sitio.current = undefined;
  else sitio.current ??= { position: "absolute", top: ref.current?.offsetTop, left: 0, right: 0 };
  return { ref, style: sitio.current, inert: !sigue };
}
