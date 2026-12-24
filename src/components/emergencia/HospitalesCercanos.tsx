"use client";

import { useMemo } from "react";
import { useUbicacion } from "@/components/proveedores/UbicacionProvider";
import {
  anexoDe,
  avisosDeFicha,
  descripcionParaVecino,
  formatearDistancia,
  HOSPITALES,
  hospitalesCercanos,
  type Cercano,
  numeroMarcable,
  urlComoLlegar,
} from "@/lib/hospitales";

/**
 * Los hospitales y clinicas con urgencias mas cercanos (ADR-113). La lista es un archivo
 * estatico y la distancia se calcula aqui: la ubicacion no sale del telefono.
 */
export function HospitalesCercanos() {
  const { coordenada, estado, solicitar } = useUbicacion();
  const cercanos = useMemo(
    () => (coordenada ? hospitalesCercanos(coordenada, undefined, 5) : []),
    [coordenada],
  );

  return (
    <div className="tarjeta space-y-3 p-4">
      <div>
        <h3 className="text-sm font-semibold text-texto">Hospitales y clínicas cerca</h3>
        <p className="mt-0.5 text-xs leading-relaxed text-suave">
          Calculado en tu teléfono: tu ubicación no se envía a nadie.
        </p>
      </div>

      {!coordenada ? (
        <div className="space-y-2">
          <button
            type="button"
            onClick={solicitar}
            disabled={estado === "buscando" || estado === "denegada" || estado === "no_soportada"}
            className="toque w-full rounded-xl bg-superficie-alta py-3 text-sm font-medium text-texto disabled:opacity-60"
          >
            {estado === "buscando" ? "Buscando tu ubicación…" : "Mostrar los más cercanos"}
          </button>
          {estado === "denegada" ? (
            <p className="text-xs leading-relaxed text-tenue">
              El permiso de ubicación está bloqueado en tu navegador. Puedes activarlo desde el
              candado de la barra de direcciones.
            </p>
          ) : null}
        </div>
      ) : (
        <ListaCercanos cercanos={cercanos} />
      )}

      <p className="text-xs leading-relaxed text-tenue">
        {HOSPITALES.aviso} El horario puede estar desactualizado o incompleto. Fuentes:
      </p>
      <ul className="text-xs text-tenue">
        {HOSPITALES.fuentes.map((f) => (
          <li key={f.id}>
            <a
              href={f.url}
              target="_blank"
              rel="noopener noreferrer"
              className="toque inline-flex items-center underline"
            >
              {f.nombre}
            </a>{" "}
            (datos al {f.fecha}; licencia {f.licencia})
          </li>
        ))}
      </ul>
    </div>
  );
}

/** La lista de resultados, separada para poder probarla sin ubicacion ni navegador. */
export function ListaCercanos({ cercanos }: { cercanos: Cercano[] }) {
  return (
    <ul className="divide-y divide-borde">
      {cercanos.map(({ establecimiento: e, distanciaM }) => {
        const marcable = numeroMarcable(e.telefono);
        const anexo = marcable ? anexoDe(e.telefono) : null;
        const { horario, porConfirmar } = avisosDeFicha(e);
        return (
          <li key={e.id} className="space-y-1.5 py-3 first:pt-0 last:pb-0">
            <div className="flex items-start justify-between gap-3">
              <p className="min-w-0 text-sm font-medium leading-snug text-texto">{e.nombre}</p>
              <span className="shrink-0 text-xs font-semibold tabular-nums text-marca">
                {formatearDistancia(distanciaM)}
              </span>
            </div>
            <p className="text-xs leading-relaxed text-tenue">{descripcionParaVecino(e)}</p>
            {horario ? <p className="text-xs leading-relaxed text-suave">{horario}</p> : null}
            {porConfirmar ? (
              <a
                href="tel:106"
                className="toque flex items-center text-xs leading-relaxed text-suave"
              >
                <span>
                  {porConfirmar} En una emergencia,{" "}
                  <span className="font-semibold text-texto underline">llama al 106</span>.
                </span>
              </a>
            ) : null}
            {anexo ? (
              <p className="text-xs leading-relaxed text-suave">Al llamar, marca el anexo {anexo}.</p>
            ) : null}
            <div className="flex gap-2">
              {marcable ? (
                <a
                  href={`tel:${marcable}`}
                  aria-label={`Llamar a ${e.nombre}${anexo ? `, anexo ${anexo}` : ""}`}
                  className="toque flex flex-1 items-center justify-center rounded-xl bg-superficie-alta px-2 text-center text-sm font-medium text-texto"
                >
                  Llamar
                </a>
              ) : null}
              <a
                href={urlComoLlegar(e)}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Cómo llegar a ${e.nombre}, se abre en Google Maps`}
                className="toque flex flex-1 items-center justify-center rounded-xl bg-superficie-alta px-2 text-center text-sm font-medium text-texto"
              >
                Cómo llegar
              </a>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
