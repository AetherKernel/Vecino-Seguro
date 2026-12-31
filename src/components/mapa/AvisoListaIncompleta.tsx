"use client";

import { useApp } from "@/components/proveedores/AppProvider";
import { completaDesdeDe, textoListaIncompleta, type IdRango } from "@/lib/mapa/filtros";
import type { IdCategoria } from "@/lib/tipos";

/** Bajo el conteo de la lista: si de lo elegido hay en el periodo más avisos de los que llegan, se dice (ADR-170). */
export function AvisoListaIncompleta({ rango, categoria }: { rango: IdRango; categoria: IdCategoria | null }) {
  const { completaDesde, completaDesdePorCategoria } = useApp();
  const desde = completaDesdeDe(categoria, completaDesde, completaDesdePorCategoria);
  const texto = textoListaIncompleta(desde, rango, Date.now());
  return texto ? <p className="text-base leading-relaxed text-ambar">{texto}</p> : null;
}
