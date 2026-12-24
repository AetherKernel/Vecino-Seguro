"use client";

import { useEffect, useState } from "react";
import type { Coordenada } from "@/lib/tipos";
import { useUbicacion } from "@/components/proveedores/UbicacionProvider";
import { Icono } from "@/components/ui/Icono";
import { centroParaTrafico, urlTrafico } from "@/lib/trafico";
import { leerZonaElegida } from "@/lib/zona-elegida";

/**
 * Abre Google Maps con la capa de trafico (ADR-113). No consulta nada desde la app: el
 * enlace lleva solo el centro del distrito de referencia, no la ubicacion exacta.
 */
export function BotonTrafico({ centroBuscado = null }: { centroBuscado?: Coordenada | null }) {
  const { coordenada } = useUbicacion();
  const [distrito, setDistrito] = useState<string | null>(null);
  useEffect(() => setDistrito(leerZonaElegida()), []);
  return (
    <div>
      <a
        href={urlTrafico(centroBuscado ?? centroParaTrafico(coordenada, distrito))}
        target="_blank"
        rel="noopener noreferrer"
        className="toque flex w-full items-center justify-center gap-2 rounded-xl border border-borde bg-superficie-alta py-3 text-sm font-medium text-texto"
      >
        <Icono nombre="mapa" className="h-4 w-4" />
        Ver el tráfico en Google Maps
      </a>
      <p className="mt-1.5 text-xs leading-relaxed text-tenue">
        Se abre en otra página de Google. Desde aquí solo va el centro de tu distrito, no tu
        ubicación exacta.
      </p>
    </div>
  );
}
