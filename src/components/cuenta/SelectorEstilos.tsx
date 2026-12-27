"use client";

import { useEstilo } from "@/components/proveedores/EstiloProvider";
import { useAvisoBreve } from "@/components/ui/AvisosBreves";
import { Icono } from "@/components/ui/Icono";
import { EditorEstilo } from "./EditorEstilo";
import { VistaPrevia } from "./VistaPrevia";
import { TituloSeccion } from "@/components/ui/primitivos";
import { descripcionDeEstilo } from "@/lib/estilos/descripciones";

/**
 * Cuenta → Estilos (ADR-118): cinco tarjetas con una vista previa real de cada estilo. Se
 * aplica al tocar y se guarda solo en este teléfono. Son botones de radio nativos, así que el
 * teclado (flechas, espacio) y los lectores de pantalla funcionan sin código extra.
 *
 * La vista previa pinta las variables de ESE estilo sobre un contenedor propio; lo fijo del
 * sistema (emergencia y categorías) se ve igual en todas, a propósito.
 */

export function SelectorEstilos() {
  const { estilo: activo, estilos, elegir } = useEstilo();
  const avisar = useAvisoBreve();

  return (
    <section aria-labelledby="titulo-estilos">
      <TituloSeccion id="titulo-estilos">
        Estilos
      </TituloSeccion>
      <p className="mb-3 text-xs leading-relaxed text-suave">
        Cambian los colores, los bordes y el mapa. Los botones de emergencia, los colores de las
        categorías y los textos legales se ven igual en todos. Tu elección se guarda solo en este
        teléfono.
      </p>
      {/* Un `fieldset` no se encoge solo: sin esto ensancha la página con letra grande (V2-078). */}
      <fieldset className="min-w-0">
        <legend className="sr-only">Estilo de la app</legend>
        {/*
          La muestra necesita 10rem para que «Infraestructura» se lea entera (V2-111): desde 360 px, cada columna
          mide eso o más; con menos ancho, la tarjeta y la muestra llevan menos relleno.
        */}
        <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,8.5rem),1fr))] gap-2 min-[22.5rem]:grid-cols-[repeat(auto-fill,minmax(min(100%,10rem),1fr))]">
          {estilos.map((e) => {
            const marcado = e.id === activo.id;
            return (
              <label key={e.id} className="relative block min-w-0 cursor-pointer">
                <input
                  type="radio"
                  name="estilo-app"
                  value={e.id}
                  aria-label={e.nombre}
                  checked={marcado}
                  onChange={() => {
                    elegir(e.id);
                    avisar(`Estilo «${e.nombre}» aplicado. Se guarda solo en este teléfono.`);
                  }}
                  className="peer sr-only"
                />
                <span className="tarjeta block space-y-1.5 border-2 p-2 transition max-[359px]:p-1 peer-checked:border-marca peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-marca">
                  <VistaPrevia estilo={e} />
                  <span className="block">
                    <span className="block min-w-0">
                      <span className="block text-sm font-semibold text-texto [overflow-wrap:break-word]">{e.nombre}</span>
                      <span className="sr-only text-xs leading-snug text-suave md:not-sr-only md:block">
                        {descripcionDeEstilo(e.id)}
                      </span>
                    </span>
                    {marcado ? (
                      <span className="mt-1 flex items-center gap-1 text-xs font-semibold text-marca">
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
      <EditorEstilo />
    </section>
  );
}
