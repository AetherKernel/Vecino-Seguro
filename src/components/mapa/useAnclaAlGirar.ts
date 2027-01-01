"use client";

import { useEffect, type RefObject } from "react";
import { anclaDeLista, cuantoBajar, type Ancla } from "@/lib/mapa/ancla";

/** Lo que tarda en asentarse la pantalla girada: cambia la ficha de hoja a panel y se suelta el bloqueo de la hoja. */
const ASENTARSE_MS = 150;

/**
 * Al cambiar el ancho de la pantalla, la lista vuelve a la fila que se estaba leyendo (V2-104). Con la hoja a
 * media altura la página está en el mapa: no se mueve, y se corrige a dónde vuelve al cerrarla (`pagina`). Si el foco
 * está en «Abrir mapa completo», lo que se sigue es ese botón.
 */
export function useAnclaAlGirar(lista: RefObject<HTMLElement | null>, pagina: RefObject<number | null>) {
  useEffect(() => {
    let ancho = window.innerWidth;
    let ancla: Ancla | null = null;
    let girando = false;
    let espera: ReturnType<typeof setTimeout> | undefined;
    const filas = () => Array.from(lista.current?.querySelectorAll<HTMLElement>("[data-fila]") ?? []);
    const alBajar = () => {
      // Los desplazamientos que provoca el giro, y el nuestro, no son la persona leyendo.
      if (girando || window.innerWidth !== ancho || pagina.current !== null) return;
      ancla = anclaDeLista(
        filas().map((f) => {
          const { top, bottom } = f.getBoundingClientRect();
          return { id: f.dataset.fila ?? "", top, bottom };
        }),
        window.scrollY,
      );
    };
    const alGirar = () => {
      if (window.innerWidth === ancho) return;
      ancho = window.innerWidth;
      girando = true;
      clearTimeout(espera);
      espera = setTimeout(() => {
        const conFoco = document.activeElement?.closest("[data-abrir-completo]");
        const fila = ancla && filas().find((f) => f.dataset.fila === ancla?.id);
        if (conFoco) conFoco.scrollIntoView({ block: "center", behavior: "instant" });
        else if (ancla && fila) {
          const top = cuantoBajar(fila.getBoundingClientRect().top, ancla, window.innerHeight);
          if (pagina.current !== null) pagina.current = window.scrollY + top;
          else window.scrollBy({ top, behavior: "instant" });
        }
        // El aviso del desplazamiento llega en el cuadro siguiente.
        requestAnimationFrame(() => requestAnimationFrame(() => (girando = false)));
      }, ASENTARSE_MS);
    };
    window.addEventListener("scroll", alBajar, { passive: true });
    window.addEventListener("resize", alGirar);
    return () => {
      clearTimeout(espera);
      window.removeEventListener("scroll", alBajar);
      window.removeEventListener("resize", alGirar);
    };
  }, [lista, pagina]);
}
