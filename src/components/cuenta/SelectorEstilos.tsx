"use client";

import type { CSSProperties } from "react";
import { useEstilo } from "@/components/proveedores/EstiloProvider";
import { Icono } from "@/components/ui/Icono";
import { CATEGORIAS } from "@/lib/categorias";
import { descripcionDeEstilo } from "@/lib/estilos/descripciones";
import type { EstiloApp } from "@/lib/estilos/tipos";
import { variablesCompletas } from "@/lib/estilos/variables";

/**
 * Cuenta → Estilos (ADR-118): cinco tarjetas con una vista previa real de cada estilo. Se
 * aplica al tocar y se guarda solo en este teléfono. Son botones de radio nativos, así que el
 * teclado (flechas, espacio) y los lectores de pantalla funcionan sin código extra.
 *
 * La vista previa pinta las variables de ESE estilo sobre un contenedor propio; lo fijo del
 * sistema (emergencia y categorías) se ve igual en todas, a propósito.
 */

function VistaPrevia({ estilo }: { estilo: EstiloApp }) {
  const variables = variablesCompletas(estilo) as CSSProperties;
  return (
    <div
      aria-hidden="true"
      style={variables}
      className="space-y-2 rounded-tarjeta border border-borde bg-fondo p-3 text-texto"
    >
      <div className="flex items-center justify-between gap-2">
        <p className="truncate text-sm font-semibold text-texto">Tu zona</p>
        <span className="rounded-full bg-marca/20 px-2 py-0.5 text-xs font-semibold text-marca">
          3 avisos
        </span>
      </div>
      <div className="rounded-xl border border-borde bg-superficie p-2">
        <p className="text-xs text-suave">Luz del poste apagada</p>
        <div className="mt-1 flex flex-wrap gap-1">
          {CATEGORIAS.map((c) => (
            <span
              key={c.id}
              className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium"
              style={{
                color: c.color,
                background: `color-mix(in srgb, ${c.color} 14%, transparent)`,
              }}
            >
              <span className="h-1.5 w-1.5 rounded-full" style={{ background: c.color }} />
              {c.nombre}
            </span>
          ))}
        </div>
        <p className="mt-1 text-xs text-tenue">hace 5 min · 2 vecinos lo confirmaron</p>
      </div>
      <div className="grid grid-cols-[1fr_auto] gap-2">
        <span className="grid place-items-center rounded-xl bg-marca py-2 text-xs font-semibold text-sobre-marca">
          Reportar
        </span>
        <span className="rounded-xl border-2 border-borde-emergencia bg-emergencia px-3 py-2 text-xs font-bold text-sobre-emergencia">
          105
        </span>
      </div>
    </div>
  );
}

export function SelectorEstilos() {
  const { estilo: activo, estilos, elegir } = useEstilo();

  return (
    <section aria-labelledby="titulo-estilos">
      <h2 id="titulo-estilos" className="etiqueta-seccion mb-2">
        Estilos
      </h2>
      <p className="mb-3 text-xs leading-relaxed text-suave">
        Cambian los colores, los bordes y el mapa. Los botones de emergencia, los colores de las
        categorías y los textos legales se ven igual en todos. Tu elección se guarda solo en este
        teléfono.
      </p>
      <fieldset>
        <legend className="sr-only">Estilo de la app</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {estilos.map((e) => {
            const marcado = e.id === activo.id;
            return (
              <label key={e.id} className="relative block cursor-pointer">
                <input
                  type="radio"
                  name="estilo-app"
                  value={e.id}
                  checked={marcado}
                  onChange={() => elegir(e.id)}
                  className="peer sr-only"
                />
                <span className="tarjeta block space-y-2 border-2 p-3 transition peer-checked:border-marca peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-marca">
                  <VistaPrevia estilo={e} />
                  <span className="flex items-start justify-between gap-2">
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-texto">{e.nombre}</span>
                      <span className="block text-xs leading-snug text-suave">
                        {descripcionDeEstilo(e.id)}
                      </span>
                    </span>
                    {marcado ? (
                      <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-marca">
                        <Icono nombre="check" className="h-4 w-4" />
                        En uso
                      </span>
                    ) : null}
                  </span>
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>
    </section>
  );
}
