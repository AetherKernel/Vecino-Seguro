"use client";

import { useMemo } from "react";
import { useUbicacion } from "@/components/proveedores/UbicacionProvider";
import { usePasosDeUbicacion } from "@/components/ubicacion/usePasosDeUbicacion";
import { Boton, FilaBotones } from "@/components/ui/Boton";
import { BotonEnlace } from "@/components/ui/BotonEnlace";
import { Tarjeta } from "@/components/ui/primitivos";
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
import { avisosDelPunto } from "@/lib/margen-ubicacion";

/** El texto de cada licencia, por fuente. */
const TEXTO_DE_LICENCIA: Record<string, string> = {
  renipress: "https://opendatacommons.org/licenses/by/1-0/",
  osm: "https://opendatacommons.org/licenses/odbl/1-0/",
};

/** «Open Data Commons Attribution License (ODC-By)» → «ODC-By». */
const licenciaCorta = (licencia: string) => /\(([^)]+)\)$/.exec(licencia)?.[1] ?? licencia;

/**
 * Los hospitales y clinicas con urgencias mas cercanos (ADR-113). La lista es un archivo
 * estatico y la distancia se calcula aqui: la ubicacion no sale del telefono.
 */
export function HospitalesCercanos() {
  const { coordenada, precisionM, sinLecturaDesde, estado, solicitar } = useUbicacion();
  const pasos = usePasosDeUbicacion();
  const cercanos = useMemo(
    () => (coordenada ? hospitalesCercanos(coordenada, undefined, 5) : []),
    [coordenada],
  );

  return (
    <Tarjeta como="div" className="space-y-3">
      <div>
        <h3 className="text-base font-semibold text-texto">Hospitales y clínicas cerca</h3>
        <p className="mt-0.5 text-base leading-relaxed text-suave">
          Calculado en tu teléfono: tu ubicación no se envía a nadie.
        </p>
      </div>

      {!coordenada ? (
        <div className="space-y-2">
          <Boton
            onClick={solicitar}
            disabled={estado === "denegada" || estado === "no_soportada"}
            cargando={estado === "buscando"}
            variante="secundario"
            className="w-full"
          >
            {estado === "buscando" ? "Buscando tu ubicación…" : "Mostrar los más cercanos"}
          </Boton>
          {estado === "denegada" ? (
            <p className="text-base leading-relaxed text-tenue">
              El permiso de ubicación está bloqueado. {pasos} Luego vuelve aquí.
            </p>
          ) : null}
          {estado === "error" || estado === "no_soportada" ? (
            <p role="status" className="text-base leading-relaxed text-tenue">
              {estado === "error"
                ? "No pudimos saber dónde estás. Activa la ubicación del teléfono y vuelve a tocar el botón."
                : "Este navegador no puede dar tu ubicación."}{" "}
              En una emergencia, llama al 106.
            </p>
          ) : null}
        </div>
      ) : (
        <>
          {avisosDelPunto(precisionM, sinLecturaDesde).map((aviso) => (
            <p key={aviso} role="status" className="text-base leading-relaxed text-ambar">
              {aviso}
            </p>
          ))}
          <ListaCercanos cercanos={cercanos} />
        </>
      )}

      <p className="text-base leading-relaxed text-tenue">
        {HOSPITALES.aviso} El horario puede estar desactualizado o incompleto.
      </p>

      {/* ODbL y ODC-By: la fuente y su licencia se ven sin tocar nada; solo el detalle se pliega. */}
      <div className="text-xs text-tenue">
        <p>Datos de:</p>
        <ul>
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
              · licencia {licenciaCorta(f.licencia)}
            </li>
          ))}
        </ul>
        <details>
          <summary className="min-h-11 cursor-pointer py-3">Fechas y texto de las licencias</summary>
          <ul className="desplegado">
            {HOSPITALES.fuentes.map((f) => (
              <li key={f.id}>
                {f.nombre}: datos al {f.fecha}.{" "}
                <a
                  href={TEXTO_DE_LICENCIA[f.id] ?? f.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="toque inline-flex items-center underline"
                >
                  {f.licencia}
                </a>
              </li>
            ))}
          </ul>
        </details>
      </div>
    </Tarjeta>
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
              <p className="min-w-0 text-base font-medium leading-snug text-texto">{e.nombre}</p>
              <span className="shrink-0 text-xs font-semibold tabular-nums text-marca">
                {formatearDistancia(distanciaM)}
              </span>
            </div>
            <p className="text-sm leading-relaxed text-tenue">{descripcionParaVecino(e)}</p>
            {horario ? <p className="text-base leading-relaxed text-suave">{horario}</p> : null}
            {porConfirmar ? (
              <a
                href="tel:106"
                className="toque flex items-center text-base leading-relaxed text-suave"
              >
                <span>
                  {porConfirmar} En una emergencia,{" "}
                  <span className="font-semibold text-texto underline">llama al 106</span>.
                </span>
              </a>
            ) : null}
            {anexo ? (
              <p className="text-base leading-relaxed text-suave">Al llamar, marca el anexo {anexo}.</p>
            ) : null}
            <FilaBotones>
              {marcable ? (
                <BotonEnlace
                  href={`tel:${marcable}`}
                  aria-label={`Llamar a ${e.nombre}${anexo ? `, anexo ${anexo}` : ""}`}
                  variante="secundario"
                >
                  Llamar
                </BotonEnlace>
              ) : null}
              <BotonEnlace
                href={urlComoLlegar(e)}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Cómo llegar a ${e.nombre}, se abre en Google Maps`}
                variante="secundario"
              >
                Cómo llegar
              </BotonEnlace>
            </FilaBotones>
          </li>
        );
      })}
    </ul>
  );
}
