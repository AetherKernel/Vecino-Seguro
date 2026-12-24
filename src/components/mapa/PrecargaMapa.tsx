"use client";

import { useEffect, useRef } from "react";
import { useEstilo } from "@/components/proveedores/EstiloProvider";
import { cargarMapLibre } from "@/lib/mapa/biblioteca";
import { puedePrecargar } from "@/lib/mapa/conexion";
import { urlEstiloMapa } from "@/lib/mapa/estilo";
import { precalentarEstilo } from "@/lib/mapa/precarga";
import { soportaWebGL2 } from "@/lib/mapa/webgl";

/**
 * Descarga el mapa por adelantado desde Inicio (ADR-119), para que entrar a la pantalla del
 * mapa no espere a la red. No pinta nada y no puede empeorar la portada:
 *  - espera a que la página termine de cargar y a un momento en que el navegador está libre;
 *  - solo si el navegador confirma wifi o cable y no hay ahorro de datos; con datos móviles, o si
 *    no lo dice, no se baja nada por adelantado y el mapa empieza a bajar al tocar «Mapa»
 *    (AdelantarMapa);
 *  - solo si hay WebGL2 (si no, se usará el mapa ligero y esto sería descargar para tirar).
 */
export function PrecargaMapa() {
  const { estilo } = useEstilo();
  // El estilo guardado llega después del primer dibujo: se lee al descargar, no al montar.
  const mapaBase = useRef(estilo.mapaBase);
  mapaBase.current = estilo.mapaBase;
  useEffect(() => {
    if (!puedePrecargar() || !soportaWebGL2()) return;
    let cancelado = false;
    // Safari no tiene requestIdleCallback.
    const ventana = window as Partial<Window>;
    let id: number | undefined;
    const trabajo = () => {
      if (cancelado) return;
      precalentarEstilo(urlEstiloMapa(mapaBase.current));
      // Lo mismo que importa la pantalla del mapa: así sus archivos ya están en la caché.
      void import("./MapaMapLibre").catch(() => undefined);
      void cargarMapLibre().catch(() => undefined);
    };
    const cuandoEsteLibre = () => {
      id = ventana.requestIdleCallback
        ? ventana.requestIdleCallback(trabajo, { timeout: 6000 })
        : window.setTimeout(trabajo, 3000);
    };
    if (document.readyState === "complete") cuandoEsteLibre();
    else window.addEventListener("load", cuandoEsteLibre, { once: true });
    return () => {
      cancelado = true;
      window.removeEventListener("load", cuandoEsteLibre);
      if (id !== undefined) {
        if (ventana.cancelIdleCallback) ventana.cancelIdleCallback(id);
        else window.clearTimeout(id);
      }
    };
    // Una sola vez por visita a Inicio.
  }, []);
  return null;
}
