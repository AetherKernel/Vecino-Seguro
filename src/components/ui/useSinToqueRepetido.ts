"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { esElMismoToque, type Toque } from "@/lib/toque-repetido";

/**
 * Cuando `clave` cambia, lo que había bajo el dedo es otra cosa: se ignora la repetición del toque que la
 * cambió (V2-094). Solo esa, y solo en ese sitio: tocar cualquier otro punto responde al instante. El teclado
 * no cuenta. Se escucha en `window`, antes que nadie, para que tampoco salga una llamada ni se cierre la hoja.
 *
 * Un botón con `data-repetible` («Siguiente») sigue siendo el mismo después de tocarlo: repetirlo sí cuenta.
 */
export function useSinToqueRepetido(clave: unknown) {
  const ultimo = useRef<Toque | null>(null);
  /** El último toque de la repetición en curso; `null` si no hay ninguna que ignorar. */
  const cadena = useRef<Toque | null>(null);
  const botonPrevio = useRef<Element | null>(null);

  useEffect(() => {
    const alTocar = (e: MouseEvent) => {
      if (e.detail === 0) return;
      const toque = { t: e.timeStamp, x: e.clientX, y: e.clientY };
      const boton = e.target instanceof Element ? e.target.closest("[data-repetible]") : null;
      const otraVez = boton !== null && boton === botonPrevio.current;
      if (!otraVez && cadena.current && esElMismoToque(cadena.current, toque)) {
        cadena.current = toque;
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      cadena.current = null;
      ultimo.current = toque;
      botonPrevio.current = boton;
    };
    window.addEventListener("click", alTocar, true);
    return () => window.removeEventListener("click", alTocar, true);
  }, []);

  useLayoutEffect(() => {
    cadena.current = ultimo.current;
  }, [clave]);
}
