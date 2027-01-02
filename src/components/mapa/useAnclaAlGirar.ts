"use client";

import { useEffect, useRef, type RefObject } from "react";
import { anclaDeLista, cuantoBajar, seMiraElMapa, type Ancla } from "@/lib/mapa/ancla";

/** Se ve entero: ni la orilla de la pantalla ni la barra de la app le tapan un borde. */
const seVeEntero = (e: Element) => {
  const { left, width, top, bottom } = e.getBoundingClientRect();
  return [top + 2, bottom - 2].every((y) => e.contains(document.elementFromPoint(left + width / 2, y)));
};

const ocupaElCentro = (e: Element) => {
  const { top, bottom } = e.getBoundingClientRect();
  return top < window.innerHeight / 2 && bottom > window.innerHeight / 2;
};

/** Lo que tarda en asentarse la pantalla girada: cambia la ficha de hoja a panel y se suelta el bloqueo de la hoja. */
const ASENTARSE_MS = 150;

/**
 * Al cambiar el ancho de la pantalla, la lista vuelve a la fila que se estaba leyendo (V2-104). Quien miraba el
 * mapa, aunque haya bajado un poco, sigue en el mapa (V2-204). Con la hoja a media altura la página está en el
 * mapa: no se mueve, y se corrige a dónde vuelve al cerrarla (`pagina`). Si se estaba viendo «Abrir mapa completo»
 * con el foco puesto, sin haber entrado en la lista, lo que se sigue es ese botón. Si no, y se estaba leyendo el aviso
 * de ubicación que va debajo del mapa (`hayAviso`), se sigue el aviso.
 */
export function useAnclaAlGirar(
  lista: RefObject<HTMLElement | null>,
  pagina: RefObject<number | null>,
  hayAviso: boolean,
) {
  const mirarAhora = useRef(() => {});
  useEffect(() => {
    let ancho = window.innerWidth;
    let ancla: Ancla | null = null;
    let girando = false;
    let enElBoton = false;
    let enElAviso = false;
    let espera: ReturnType<typeof setTimeout> | undefined;
    const filas = () => Array.from(lista.current?.querySelectorAll<HTMLElement>("[data-fila]") ?? []);
    const botonConFoco = () => document.activeElement?.closest("[data-abrir-completo]");
    // Los desplazamientos y los cambios de foco que provoca el giro, y los nuestros, no son de la persona.
    const esDelGiro = () => girando || window.innerWidth !== ancho;
    const avisoSuelto = () => document.querySelector("[data-aviso-suelto]");
    const mirar = () => {
      if (esDelGiro()) return;
      // Echado, el botón acompaña a la lista mientras baja: verlo no basta.
      const enLaLista = (filas()[0]?.getBoundingClientRect().top ?? 0) < 0;
      const r = botonConFoco()?.getBoundingClientRect();
      enElBoton = r !== undefined && r.bottom > 0 && r.top < window.innerHeight && !enLaLista;
      // Que asome abajo no basta: quien volvió al mapa se queda en el mapa.
      const aviso = avisoSuelto();
      enElAviso = aviso !== null && !enLaLista && (ocupaElCentro(aviso) || seVeEntero(aviso));
    };
    mirarAhora.current = mirar;
    const alBajar = () => {
      mirar();
      if (esDelGiro() || pagina.current !== null) return;
      const mapa = document.querySelector(".recuadro-mapa")?.getBoundingClientRect();
      const caja = lista.current?.getBoundingClientRect();
      if (mapa && caja && seMiraElMapa(mapa, caja, window.innerHeight)) return void (ancla = null);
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
        const aviso = enElAviso && pagina.current === null ? avisoSuelto() : null;
        const fila = ancla && filas().find((f) => f.dataset.fila === ancla?.id);
        if (boton) {
          if (!seVeEntero(boton)) boton.scrollIntoView({ block: "nearest", behavior: "instant" });
        } else if (aviso) {
          // Desde su título: con letra grande puede ser más alto que la pantalla.
          if (!seVeEntero(aviso)) aviso.scrollIntoView({ block: "start", behavior: "instant" });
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
    document.addEventListener("focusin", mirar);
    window.addEventListener("resize", alGirar);
    return () => {
      clearTimeout(espera);
      window.removeEventListener("scroll", alBajar);
      document.removeEventListener("focusin", mirar);
      window.removeEventListener("resize", alGirar);
    };
  }, [lista, pagina]);
  // Al aparecer puede no mover la página, y entonces nadie avisa de que ya se ve.
  useEffect(() => mirarAhora.current(), [hayAviso]);
}
