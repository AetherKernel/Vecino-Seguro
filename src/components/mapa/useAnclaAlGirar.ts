"use client";

import { useEffect, type RefObject } from "react";
import { anclaDeLista, cuantoBajar, type Ancla } from "@/lib/mapa/ancla";

/** Se ve entero: ni la orilla de la pantalla ni la barra de la app le tapan un borde. */
const seVeEntero = (e: Element) => {
  const { left, width, top, bottom } = e.getBoundingClientRect();
  return [top + 2, bottom - 2].every((y) => e.contains(document.elementFromPoint(left + width / 2, y)));
};

/** Lo que tarda en asentarse la pantalla girada: cambia la ficha de hoja a panel y se suelta el bloqueo de la hoja. */
const ASENTARSE_MS = 150;

/**
 * Al cambiar el ancho de la pantalla, la lista vuelve a la fila que se estaba leyendo (V2-104). Con la hoja a
 * media altura la página está en el mapa: no se mueve, y se corrige a dónde vuelve al cerrarla (`pagina`). Si se
 * estaba viendo «Abrir mapa completo» con el foco puesto, sin haber entrado en la lista, lo que se sigue es ese botón.
 */
export function useAnclaAlGirar(lista: RefObject<HTMLElement | null>, pagina: RefObject<number | null>) {
  useEffect(() => {
    let ancho = window.innerWidth;
    let ancla: Ancla | null = null;
    let girando = false;
    let enElBoton = false;
    let espera: ReturnType<typeof setTimeout> | undefined;
    const filas = () => Array.from(lista.current?.querySelectorAll<HTMLElement>("[data-fila]") ?? []);
    const botonConFoco = () => document.activeElement?.closest("[data-abrir-completo]");
    // Los desplazamientos y los cambios de foco que provoca el giro, y los nuestros, no son de la persona.
    const esDelGiro = () => girando || window.innerWidth !== ancho;
    const mirarBoton = () => {
      if (esDelGiro()) return;
      const r = botonConFoco()?.getBoundingClientRect();
      // Echado, el botón acompaña a la lista mientras baja: verlo no basta.
      const enLaLista = (filas()[0]?.getBoundingClientRect().top ?? 0) < 0;
      enElBoton = r !== undefined && r.bottom > 0 && r.top < window.innerHeight && !enLaLista;
    };
    const alBajar = () => {
      mirarBoton();
      if (esDelGiro() || pagina.current !== null) return;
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
        const boton = enElBoton ? botonConFoco() : null;
        const fila = ancla && filas().find((f) => f.dataset.fila === ancla?.id);
        if (boton) {
          if (!seVeEntero(boton)) boton.scrollIntoView({ block: "nearest", behavior: "instant" });
        } else if (ancla && fila) {
          const top = cuantoBajar(fila.getBoundingClientRect().top, ancla, window.innerHeight);
          if (pagina.current !== null) pagina.current = window.scrollY + top;
          else window.scrollBy({ top, behavior: "instant" });
        }
        // El aviso del desplazamiento llega en el cuadro siguiente.
        requestAnimationFrame(() => requestAnimationFrame(() => (girando = false)));
      }, ASENTARSE_MS);
    };
    window.addEventListener("scroll", alBajar, { passive: true });
    document.addEventListener("focusin", mirarBoton);
    window.addEventListener("resize", alGirar);
    return () => {
      clearTimeout(espera);
      window.removeEventListener("scroll", alBajar);
      document.removeEventListener("focusin", mirarBoton);
      window.removeEventListener("resize", alGirar);
    };
  }, [lista, pagina]);
}
