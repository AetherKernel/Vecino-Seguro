"use client";

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { useUbicacion } from "@/components/proveedores/UbicacionProvider";
import { zonaIdDe } from "@/lib/geo";
import { sismosCompartidos, sismosEnElServidor } from "@/lib/sismos-compartidos";
import {
  construirMapaIntensidad,
  evaluarAlerta,
  type IdIntensidad,
  type RespuestaIntensidad,
  type ResultadoAlerta,
  type SismoOficial,
} from "@/lib/sismos-oficiales";
import { cargarRespuestas, guardarRespuesta } from "@/lib/sismos-repositorio";
import { nombreDeZona } from "@/lib/zonas";

/**
 * Sismos oficiales del IGP mas las respuestas de intensidad del vecino (ADR-042).
 *
 * Consulta /api/sismos, que hace de puente con el IGP y vive en el backend (ADR-105).
 * Sin backend la ruta no existe: se avisa con honestidad y la pantalla sigue.
 * La consulta es una sola para todos los que usan el hook (`sismos-compartidos.ts`).
 */

export interface SismoConContexto {
  sismo: SismoOficial;
  alerta: ResultadoAlerta;
  /** Como dijo el vecino que lo sintio, si respondio. */
  miIntensidad: IdIntensidad | null;
}

export function useSismosOficiales() {
  const { coordenada } = useUbicacion();
  const { sismos, cargando, degradado, noDisponible, ahora } = useSyncExternalStore(
    sismosCompartidos.suscribir,
    sismosCompartidos.leer,
    sismosEnElServidor,
  );
  const [respuestas, setRespuestas] = useState<RespuestaIntensidad[]>([]);

  useEffect(() => {
    setRespuestas(cargarRespuestas());
  }, []);

  const responder = useCallback(
    (sismoId: string, intensidad: IdIntensidad) => {
      // Sin ubicacion la respuesta no sirve para el mapa: no se sabe de que zona es.
      const zona = coordenada
        ? { zonaId: zonaIdDe(coordenada), zonaNombre: nombreDeZona(coordenada) }
        : { zonaId: "sin-zona", zonaNombre: "Zona no identificada" };

      setRespuestas(
        guardarRespuesta({
          sismoId,
          intensidad,
          zonaId: zona.zonaId,
          zonaNombre: zona.zonaNombre,
          respondidoEn: Date.now(),
        }),
      );
    },
    [coordenada],
  );

  const conContexto = useMemo<SismoConContexto[]>(
    () =>
      sismos.map((sismo) => ({
        sismo,
        alerta: evaluarAlerta(sismo, coordenada, ahora),
        miIntensidad: respuestas.find((r) => r.sismoId === sismo.id)?.intensidad ?? null,
      })),
    [sismos, coordenada, ahora, respuestas],
  );

  /** El sismo que merece sonar ahora mismo: el mas reciente que cumple la politica. */
  const alertaActiva = useMemo(
    () => conContexto.find((s) => s.alerta.alertar) ?? null,
    [conContexto],
  );

  const mapaDe = useCallback(
    (sismoId: string) => construirMapaIntensidad(sismoId, respuestas),
    [respuestas],
  );

  return {
    sismos: conContexto,
    alertaActiva,
    cargando,
    degradado,
    noDisponible,
    responder,
    mapaDe,
    ahora,
  };
}
