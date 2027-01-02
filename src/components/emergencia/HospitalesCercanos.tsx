"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useUbicacion } from "@/components/proveedores/UbicacionProvider";
import { usePasosDeUbicacion } from "@/components/ubicacion/usePasosDeUbicacion";
import { Boton, FilaBotones } from "@/components/ui/Boton";
import { BotonEnlace } from "@/components/ui/BotonEnlace";
import { CampoLista } from "@/components/ui/Campo";
import { Tarjeta } from "@/components/ui/primitivos";
import {
  anexoDe,
  avisosDeFicha,
  descripcionParaVecino,
  distanciaDesdeElCentro,
  formatearDistancia,
  HOSPITALES,
  hospitalesCercanos,
  type Cercano,
  numeroMarcable,
  urlComoLlegar,
} from "@/lib/hospitales";
import { enCientos } from "@/lib/mapa/orden";
import { avisosDelPunto, puntoDemasiadoImpreciso } from "@/lib/margen-ubicacion";
import { alCambiarZonaElegida, guardarZonaElegida, leerZonaElegida } from "@/lib/zona-elegida";
import { coordenadaDeDistrito, listaDistritos } from "@/lib/zonas";

/** El texto de cada licencia, por fuente. */
const TEXTO_DE_LICENCIA: Record<string, string> = {
  renipress: "https://opendatacommons.org/licenses/by/1-0/",
  osm: "https://opendatacommons.org/licenses/odbl/1-0/",
};

/** «Open Data Commons Attribution License (ODC-By)» → «ODC-By». */
const licenciaCorta = (licencia: string) => /\(([^)]+)\)$/.exec(licencia)?.[1] ?? licencia;

/** El título de la tarjeta, a donde lleva «Hospitales cerca» de Inicio. */
export const ID_HOSPITALES = "hospitales-cerca";

/** Los que se ven sin tocar: con más, la columna de escritorio se alargaba sola (V2-157, ADR-169). */
const A_LA_VISTA = 3;

/**
 * Los hospitales y clinicas con urgencias mas cercanos (ADR-113). La lista es un archivo
 * estatico y la distancia se calcula aqui: la ubicacion no sale del telefono. Con un punto
 * demasiado impreciso se ordena desde el centro del distrito de «Tu zona» (ADR-175). La advertencia, las
 * fuentes y las licencias van con la lista: sin ningún hospital a la vista no hay dato que acreditar (ADR-179).
 */
export function HospitalesCercanos() {
  const { coordenada, precisionM, sinLecturaDesde, estado, solicitar } = useUbicacion();
  const pasos = usePasosDeUbicacion();
  const [distrito, setDistrito] = useState<string | null>(null);
  useEffect(() => {
    setDistrito(leerZonaElegida());
    return alCambiarZonaElegida(setDistrito);
  }, []);
  const porDistrito = coordenada !== null && puntoDemasiadoImpreciso(precisionM);
  const desde = porDistrito ? (distrito ? coordenadaDeDistrito(distrito) : null) : coordenada;
  const cercanos = useMemo(() => (desde ? hospitalesCercanos(desde, undefined, 5) : []), [desde]);
  const [verTodos, setVerTodos] = useState(false);

  // Si lo que tenía el foco se va al cambiar la lista, queda en el título, sin mover la pantalla.
  const titulo = useRef<HTMLHeadingElement>(null);
  /** Lo último que tuvo el foco dentro de la tarjeta. */
  const enfocado = useRef<Element | null>(null);
  useLayoutEffect(() => {
    const ido = enfocado.current !== null && !enfocado.current.isConnected;
    if (ido && document.activeElement === document.body) titulo.current?.focus({ preventScroll: true });
  }, [porDistrito, cercanos]);

  return (
    <Tarjeta
      como="div"
      className="@container space-y-3"
      onFocus={(e) => {
        enfocado.current = e.target;
      }}
    >
      <div>
        <h3
          ref={titulo}
          id={ID_HOSPITALES}
          tabIndex={-1}
          className="scroll-mt-[calc(env(safe-area-inset-top,0px)+2rem)] text-base font-semibold text-texto outline-none"
        >
          Hospitales y clínicas cerca
        </h3>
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
              El permiso de ubicación está bloqueado. {pasos} Luego vuelve aquí. En una emergencia, llama al
              106.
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
          {porDistrito ? (
            <div className="space-y-2">
              <p className="text-base leading-relaxed text-ambar">
                Tu ubicación falla por unos {enCientos(precisionM ?? 0)}.
              </p>
              {/*
                Siempre puesta: con el teclado, cada flecha cambia el distrito sin cerrar nada (VS-70). Lo que cambia
                al elegir va debajo, para que no se mueva bajo el dedo.
              */}
              <CampoLista
                etiqueta="Distrito de «Tu zona»"
                value={distrito ?? ""}
                onChange={(e) => {
                  const lista = e.currentTarget;
                  if (!lista.value) return;
                  const antes = lista.getBoundingClientRect().top;
                  setDistrito(lista.value);
                  guardarZonaElegida(lista.value);
                  // En Inicio, «Tu zona» está arriba y cambia de alto: sin esto, en algunos navegadores la lista salta.
                  requestAnimationFrame(() => window.scrollBy(0, lista.getBoundingClientRect().top - antes));
                }}
              >
                <option value="">Elige tu distrito</option>
                {listaDistritos().map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </CampoLista>
              <p role="status" className="text-base leading-relaxed text-ambar">
                {distrito
                  ? `Mostramos los más cercanos al centro de ${distrito}.`
                  : "Elige tu distrito para ver los más cercanos a su centro. Se guarda solo en tu teléfono."}
              </p>
              <a href="tel:106" className="toque flex items-center text-base leading-relaxed text-suave">
                <span>
                  En una emergencia, <span className="font-semibold text-texto underline">llama al 106</span>.
                </span>
              </a>
            </div>
          ) : (
            avisosDelPunto(precisionM, sinLecturaDesde).map((aviso) => (
              <p key={aviso} role="status" className="text-base leading-relaxed text-ambar">
                {aviso}
              </p>
            ))
          )}
          {cercanos.length > 0 ? (
            <ListaCercanos
              cercanos={verTodos ? cercanos : cercanos.slice(0, A_LA_VISTA)}
              desdeElCentro={porDistrito}
            />
          ) : null}
          {cercanos.length > A_LA_VISTA ? (
            <Boton
              variante="secundario"
              className="w-full"
              aria-expanded={verTodos}
              onClick={() => setVerTodos((v) => !v)}
            >
              {verTodos ? "Ver menos" : `Ver ${(cercanos.length - A_LA_VISTA).toString()} más`}
            </Boton>
          ) : null}
        </>
      )}

      {cercanos.length > 0 ? <Fuentes /> : null}
    </Tarjeta>
  );
}

/** Lo que acompaña a la lista siempre que se ve: la advertencia de urgencias, de quién son los datos y su licencia. */
function Fuentes() {
  return (
    <>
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
    </>
  );
}

/** La lista de resultados, separada para poder probarla sin ubicacion ni navegador. */
export function ListaCercanos({ cercanos, desdeElCentro = false }: { cercanos: Cercano[]; desdeElCentro?: boolean }) {
  return (
    // Donde hay ancho de sobra, uno al lado del otro (ADR-169), con los botones de cada fila a la misma altura.
    <ul className="divide-y divide-borde @2xl:grid @2xl:grid-cols-3 @2xl:gap-x-6 @2xl:gap-y-4 @2xl:divide-y-0">
      {cercanos.map(({ establecimiento: e, distanciaM }) => {
        const marcable = numeroMarcable(e.telefono);
        const anexo = marcable ? anexoDe(e.telefono) : null;
        const { horario, porConfirmar } = avisosDeFicha(e);
        return (
          <li key={e.id} className="space-y-1.5 py-3 first:pt-0 last:pb-0 @2xl:flex @2xl:flex-col @2xl:py-0">
            <div className="flex items-start justify-between gap-3">
              <p className="min-w-0 text-base font-medium leading-snug text-texto">{e.nombre}</p>
              {desdeElCentro ? null : (
                <span className="shrink-0 text-xs font-semibold tabular-nums text-marca">
                  {formatearDistancia(distanciaM)}
                </span>
              )}
            </div>
            {/* En su propio renglón: es una frase, y al lado del nombre lo estrujaba. */}
            {desdeElCentro ? (
              <p className="text-base leading-relaxed text-marca">{distanciaDesdeElCentro(distanciaM)}</p>
            ) : null}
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
            <FilaBotones className="@2xl:mt-auto">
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
