"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { GrupoChips } from "@/components/ui/GrupoChips";
import { Icono } from "@/components/ui/Icono";
import { useSinToqueRepetido } from "@/components/ui/useSinToqueRepetido";
import type { IdRango, RangoDeFecha } from "@/lib/mapa/filtros";
import { ladosConMas } from "@/lib/tira";

/**
 * La fecha en un botón que dice la elegida y abre sus opciones debajo, sobre el mapa (ADR-154). El botón va en la
 * fila de filtros (`fila`) y las opciones fuera de ella: del alto de la fila sale la parte libre del mapa, y no
 * debe cambiar al abrirlas. Se cierra al elegir, con Escape, tocando fuera o al salir con Tab.
 */
export function FiltroFecha({
  rangos,
  rango,
  onCambio,
  onAbrir,
  fila,
}: {
  rangos: readonly RangoDeFecha[];
  rango: IdRango;
  onCambio: (rango: IdRango) => void;
  onAbrir: () => void;
  /** Arma la fila con el botón de la fecha al final. */
  fila: (boton: ReactNode) => ReactNode;
}) {
  const [abierto, setAbierto] = useState(false);
  const boton = useRef<HTMLButtonElement>(null);
  const opciones = useRef<HTMLDivElement>(null);
  const lista = useRef<HTMLDivElement>(null);
  const id = useId();
  // Las opciones salen y se van bajo el dedo: un doble toque no debe caer en lo que quede ahí.
  useSinToqueRepetido(abierto);

  // Con letra grande o el teléfono echado no caben las cuatro: abre con la elegida a la vista y el borde por donde
  // sigue se difumina, como la tira de tipos (V2-136).
  useLayoutEffect(() => {
    const caja = lista.current;
    if (!abierto || !caja) return;
    const marcar = () => {
      // Se miden las opciones y no el margen que las rodea: si solo falta margen, no hay nada más que ver.
      const grupo = caja.firstElementChild!.getBoundingClientRect();
      const mas = ladosConMas(caja.getBoundingClientRect().top - grupo.top, caja.clientHeight, grupo.height);
      if (mas) caja.dataset.masAlto = { izquierda: "arriba", derecha: "abajo", ambos: "ambos" }[mas];
      else delete caja.dataset.masAlto;
    };
    // Al medio, lejos de los dos bordes difuminados. `scrollIntoView` movería también la página.
    const medio = (e: Element) => e.getBoundingClientRect().top + e.getBoundingClientRect().height / 2;
    const elegida = caja.querySelector('[aria-pressed="true"]');
    if (elegida) caja.scrollTop += medio(elegida) - medio(caja);
    marcar();
    const observador = new ResizeObserver(marcar);
    observador.observe(caja);
    caja.addEventListener("scroll", marcar, { passive: true });
    return () => {
      observador.disconnect();
      caja.removeEventListener("scroll", marcar);
    };
  }, [abierto]);

  const cerrar = () => {
    setAbierto(false);
    boton.current?.focus({ preventScroll: true });
  };

  useEffect(() => {
    if (!abierto) return;
    const esDeAqui = (n: EventTarget | null) =>
      n instanceof Node && (boton.current?.contains(n) || opciones.current?.contains(n));
    const alTocar = (e: PointerEvent) => {
      if (!esDeAqui(e.target)) setAbierto(false);
    };
    const alEnfocar = (e: FocusEvent) => {
      if (!esDeAqui(e.target)) setAbierto(false);
    };
    // Antes que la ficha del panel: un Escape cierra una sola cosa.
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      e.preventDefault();
      cerrar();
    };
    document.addEventListener("pointerdown", alTocar, true);
    document.addEventListener("focusin", alEnfocar);
    document.addEventListener("keydown", alTeclear, true);
    return () => {
      document.removeEventListener("pointerdown", alTocar, true);
      document.removeEventListener("focusin", alEnfocar);
      document.removeEventListener("keydown", alTeclear, true);
    };
  }, [abierto]);

  const elegido = rangos.find((r) => r.id === rango);
  return (
    <>
      {fila(
        <button
          ref={boton}
          type="button"
          aria-expanded={abierto}
          aria-controls={abierto ? id : undefined}
          aria-label={`Desde cuándo: ${elegido?.nombre ?? elegido?.etiqueta}`}
          onClick={() => {
            if (!abierto) onAbrir();
            setAbierto(!abierto);
          }}
          // Con una fecha elegida lleva la marca, como el tipo elegido: así se nota que faltan avisos.
          className={`toque pointer-events-auto flex shrink-0 items-center gap-1 rounded-[22px] border py-[8px] pl-[14px] pr-[10px] text-xs font-medium whitespace-nowrap ${
            rango === "todo" ? "border-tenue bg-superficie text-suave" : "chip-marca border-marca text-marca"
          }`}
        >
          {elegido?.etiqueta}
          <Icono
            nombre="desplegar"
            className={`h-4 w-4 transition-[rotate] duration-(--dur-media) ${abierto ? "rotate-180" : ""}`}
          />
        </button>,
      )}
      {abierto ? (
        <div
          ref={opciones}
          id={id}
          // El ancho deja las cuatro de a dos: en una fila tapaban el mapa de lado a lado. Con letra muy grande usa todo
          // el alto que queda: en un mapa bajo no se vería ni una.
          className="tarjeta pointer-events-auto z-10 col-start-1 row-start-2 mx-3 flex max-h-[calc(100%-0.5rem)] min-h-0 max-w-[13rem] flex-col self-start justify-self-end shadow-lg @max-[14rem]:-mt-2 @max-[14rem]:max-h-[calc(100%+0.5rem)]"
        >
          {/* El difuminado va por dentro: el borde de la tarjeta se ve entero. */}
          <div ref={lista} className="min-h-0 scroll-py-[30%] overflow-y-auto overscroll-contain p-2">
            <GrupoChips
              etiqueta="Desde cuándo"
              opciones={rangos.map((r) => ({ valor: r.id, texto: r.etiqueta, nombre: r.nombre }))}
              valor={rango}
              onCambio={(r) => {
                onCambio(r);
                cerrar();
              }}
              alQuitar={cerrar}
              visto
            />
          </div>
        </div>
      ) : null}
    </>
  );
}
