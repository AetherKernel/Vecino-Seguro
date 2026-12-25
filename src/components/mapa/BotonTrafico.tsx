"use client";

import { useEffect, useState } from "react";
import { BotonEnlace } from "@/components/ui/BotonEnlace";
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
      <BotonEnlace
        href={urlTrafico(centroBuscado ?? centroParaTrafico(coordenada, distrito))}
        target="_blank"
        rel="noopener noreferrer"
        variante="secundario"
      >
        <Icono nombre="mapa" className="h-4 w-4" />
        Ver el tráfico en Google Maps
      </BotonEnlace>
      <p className="mt-1.5 text-base leading-relaxed text-tenue">
        Se abre en otra página de Google. Desde aquí solo va el centro de tu distrito, no tu
        ubicación exacta.
      </p>
    </div>
  );
}
