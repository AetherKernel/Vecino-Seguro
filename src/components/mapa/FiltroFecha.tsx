"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { GrupoChips } from "@/components/ui/GrupoChips";
import { Icono } from "@/components/ui/Icono";
import { useSinToqueRepetido } from "@/components/ui/useSinToqueRepetido";
import { RANGOS_FECHA, type IdRango } from "@/lib/mapa/filtros";

const OPCIONES = RANGOS_FECHA.map((r) => ({ valor: r.id, texto: r.etiqueta, nombre: r.nombre }));

/**
 * La fecha en un botón que dice la elegida y abre sus opciones debajo, sobre el mapa (ADR-154). El botón va en la
 * fila de filtros (`fila`) y las opciones fuera de ella: del alto de la fila sale la parte libre del mapa, y no
 * debe cambiar al abrirlas. Se cierra al elegir, con Escape, tocando fuera o al salir con Tab.
 */
export function FiltroFecha({
  rango,
  onCambio,
  onAbrir,
  fila,
}: {
  rango: IdRango;
  onCambio: (rango: IdRango) => void;
  onAbrir: () => void;
  /** Arma la fila con el botón de la fecha al final. */
  fila: (boton: ReactNode) => ReactNode;
}) {
  const [abierto, setAbierto] = useState(false);
  const boton = useRef<HTMLButtonElement>(null);
  const opciones = useRef<HTMLDivElement>(null);
  const id = useId();
  // Las opciones salen y se van bajo el dedo: un doble toque no debe caer en lo que quede ahí.
  useSinToqueRepetido(abierto);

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

  const elegido = RANGOS_FECHA.find((r) => r.id === rango);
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
          // El ancho deja las cuatro de a dos: en una fila tapaban el mapa de lado a lado.
          className="tarjeta pointer-events-auto mx-3 mb-2 min-h-0 max-w-[13rem] self-end overflow-y-auto overscroll-contain p-2 shadow-lg"
        >
          <GrupoChips
            etiqueta="Desde cuándo"
            opciones={OPCIONES}
            valor={rango}
            onCambio={(r) => {
              onCambio(r);
              cerrar();
            }}
            alQuitar={cerrar}
            visto
          />
        </div>
      ) : null}
    </>
  );
}
