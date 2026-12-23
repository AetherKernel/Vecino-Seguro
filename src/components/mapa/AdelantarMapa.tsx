"use client";

import { useEffect } from "react";
import { useEstilo } from "@/components/proveedores/EstiloProvider";
import { cargarMapLibre } from "@/lib/mapa/biblioteca";
import { puedeAdelantarAlTocar } from "@/lib/mapa/conexion";
import { urlEstiloMapa } from "@/lib/mapa/estilo";
import { precalentarEstilo } from "@/lib/mapa/precarga";
import { soportaWebGL2 } from "@/lib/mapa/webgl";

/**
 * Empieza a bajar el mapa en el momento en que la persona toca (o se acerca con el dedo o el
 * puntero a) un enlace al mapa: la pestaña «Mapa», «Ver el mapa», el portal de Inicio (ADR-119).
 * Así no se gastan datos por adelantado, y la descarga ya va en camino durante el cambio de
 * pantalla. Un solo oyente delegado en toda la app; no pinta nada.
 */
export function AdelantarMapa() {
  const { estilo } = useEstilo();
  useEffect(() => {
    let hecho = false;
    const alAcercarse = (e: Event) => {
      if (hecho || !(e.target instanceof Element)) return;
      if (!e.target.closest('a[href="/mapa"]')) return;
      if (!puedeAdelantarAlTocar() || !soportaWebGL2()) return;
      hecho = true;
      precalentarEstilo(urlEstiloMapa(estilo.mapaBase));
      void import("./MapaMapLibre").catch(() => undefined);
      void cargarMapLibre().catch(() => undefined);
    };
    const eventos = ["pointerdown", "touchstart", "focusin"] as const;
    for (const nombre of eventos) document.addEventListener(nombre, alAcercarse, { passive: true });
    return () => {
      for (const nombre of eventos) document.removeEventListener(nombre, alAcercarse);
    };
  }, [estilo.mapaBase]);
  return null;
}
