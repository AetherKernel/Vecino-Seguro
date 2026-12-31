"use client";

import { useEffect, useRef } from "react";
import { Boton } from "@/components/ui/Boton";
import { Icono } from "@/components/ui/Icono";
import { useSinToqueRepetido } from "@/components/ui/useSinToqueRepetido";
import { obtenerCategoria, tinte } from "@/lib/categorias";
import { tiempoRelativo } from "@/lib/formato";
import { textoDeCuantos, textoDeEsquina } from "@/lib/mapa/esquina";
import type { Reporte } from "@/lib/tipos";

/**
 * «3 avisos en esta esquina»: lo que hay en un grupo que el mapa no puede separar. Va sobre el mapa, sin moverlo, y
 * si no cabe se desplaza por dentro. Se cierra con su botón, con Escape, al mover el mapa o al abrir un aviso.
 */
export function ListaDeEsquina({
  clave,
  avisos,
  onAbrir,
  onCerrar,
}: {
  /** Cambia con la esquina: el foco va a la lista nueva. */
  clave: string;
  avisos: readonly Reporte[];
  onAbrir: (id: string) => void;
  onCerrar: () => void;
}) {
  const caja = useRef<HTMLElement>(null);
  // La lista sale bajo el dedo que tocó el grupo.
  useSinToqueRepetido(clave);
  useEffect(() => {
    caja.current?.scrollTo(0, 0);
    caja.current?.focus({ preventScroll: true });
    caja.current?.scrollIntoView({ block: "nearest" });
  }, [clave]);

  useEffect(() => {
    // Antes que la ficha del panel, si está abierta: un Escape cierra una sola cosa.
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      e.preventDefault();
      onCerrar();
    };
    document.addEventListener("keydown", alTeclear, true);
    return () => document.removeEventListener("keydown", alTeclear, true);
  }, [onCerrar]);

  const titulo = textoDeEsquina(avisos.length);
  return (
    <section
      ref={caja}
      tabIndex={-1}
      aria-label={titulo}
      className="tarjeta absolute inset-x-3 bottom-12 z-[1110] max-h-[calc(100%-3.5rem)] scroll-mb-24 overflow-y-auto overscroll-contain shadow-lg outline-none! max-[14rem]:bottom-2 max-[14rem]:max-h-[calc(100%-1rem)] sm:right-auto sm:w-96 sm:max-w-[calc(100%-1.5rem)]"
    >
      {/* Con la letra muy grande el título fijo no dejaría ver los avisos. */}
      <div className="top-0 z-10 flex items-center justify-between gap-2 border-b border-borde bg-superficie pl-3 min-[18rem]:sticky">
        <h2 className="min-w-0 py-2 text-base font-semibold text-texto max-[14rem]:text-sm">
          {textoDeCuantos(avisos.length)}
          {/* Con letra muy grande el título ocupaba medio recuadro: el resto queda para el lector de pantalla (V2-128). */}
          <span className="max-[14rem]:sr-only"> en esta esquina</span>
        </h2>
        <Boton variante="icono" aria-label="Cerrar la lista de esta esquina" onClick={onCerrar}>
          <Icono nombre="cerrar" className="h-5 w-5" />
        </Boton>
      </div>
      <ul className="divide-y divide-borde">
        {avisos.map((r) => {
          const categoria = obtenerCategoria(r.categoria);
          return (
            <li key={r.id}>
              <button
                type="button"
                onClick={() => onAbrir(r.id)}
                className="toque flex w-full items-center gap-2.5 px-3 py-2 text-left active:bg-superficie-alta focus-visible:-outline-offset-2!"
              >
                {/* Con letra muy grande el icono le quitaba el ancho al texto, que ya dice la categoría. */}
                <span
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-lg max-[14rem]:hidden"
                  style={{ backgroundColor: tinte(categoria.color, 12), color: categoria.color }}
                >
                  <Icono nombre={categoria.icono} className="h-4 w-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-2 text-sm text-texto min-[18rem]:line-clamp-1">{r.descripcion || categoria.nombre}</span>
                  <span className="block text-xs text-tenue">
                    {r.descripcion ? `${categoria.nombre} · ` : ""}
                    {tiempoRelativo(r.creadoEn)}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
