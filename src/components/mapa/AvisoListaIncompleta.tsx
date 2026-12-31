"use client";

import { useApp } from "@/components/proveedores/AppProvider";
import { textoListaIncompleta, type IdRango } from "@/lib/mapa/filtros";

/** Bajo el conteo de la lista: si el periodo elegido tiene más avisos de los que llegan, se dice (ADR-170). */
export function AvisoListaIncompleta({ rango }: { rango: IdRango }) {
  const { completaDesde } = useApp();
  const texto = textoListaIncompleta(completaDesde, rango, Date.now());
  return texto ? <p className="text-base leading-relaxed text-ambar">{texto}</p> : null;
}
