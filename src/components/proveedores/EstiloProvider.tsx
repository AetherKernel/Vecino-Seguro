"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { borrarSeleccion, guardarSeleccion, leerSeleccion } from "@/lib/estilos/almacen";
import { ESTILOS_INCLUIDOS, estiloPorDefecto, estiloPorId } from "@/lib/estilos/catalogo";
import {
  borrarEstiloPropio,
  borrarEstilosPropios,
  guardarEstiloPropio,
  leerEstilosPropios,
  type ResultadoGuardado,
} from "@/lib/estilos/propios";
import type { EstiloApp } from "@/lib/estilos/tipos";
import { variablesCompletas } from "@/lib/estilos/variables";

/**
 * Estilo activo de la app (ADR-118). El primer pintado lo resuelve public/aplicar-estilo.js
 * antes de hidratar; este proveedor lo toma como fuente de verdad en cuanto hidrata:
 * re-valida lo guardado (si no pasa, vuelve a Noche y lo borra), reaplica las variables y
 * expone la lista de estilos y la forma de elegir uno.
 */

interface EstadoEstilo {
  /** Estilo activo. */
  estilo: EstiloApp;
  /** Estilos que se pueden elegir: los incluidos y los propios. */
  estilos: readonly EstiloApp[];
  /** Los que creó la persona, guardados solo en este teléfono (ADR-121). */
  propios: readonly EstiloApp[];
  elegir: (id: string) => void;
  /** Guarda un estilo propio (si pasa la revisión) y lo aplica. */
  guardarPropio: (estilo: EstiloApp) => ResultadoGuardado;
  borrarPropio: (id: string) => void;
  /** Vuelve a Noche y olvida lo guardado («Borrar mis datos»). */
  restablecer: () => void;
}

const Contexto = createContext<EstadoEstilo | null>(null);

/** Escribe un estilo sobre <html>: variables, esquema y color de la barra del navegador. */
export function aplicarEstiloAlDocumento(
  estilo: EstiloApp,
  raiz: HTMLElement = document.documentElement,
): void {
  for (const [nombre, valor] of Object.entries(variablesCompletas(estilo))) {
    raiz.style.setProperty(nombre, valor);
  }
  raiz.setAttribute("data-esquema", estilo.esquema);
  raiz.setAttribute("data-contraste", estilo.contraste);
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", estilo.colores.fondo);
}

export function ProveedorEstilo({ children }: { children: ReactNode }) {
  const [estilo, setEstilo] = useState<EstiloApp>(() => estiloPorDefecto());
  const [propios, setPropios] = useState<EstiloApp[]>([]);

  // Al hidratar: lo guardado manda, pero solo si sigue siendo un estilo valido.
  useEffect(() => {
    const guardados = leerEstilosPropios();
    setPropios(guardados);
    const guardado = leerSeleccion();
    if (!guardado) return;
    const encontrado = estiloPorId(guardado.id) ?? guardados.find((e) => e.id === guardado.id);
    if (!encontrado) {
      borrarSeleccion();
      aplicarEstiloAlDocumento(estiloPorDefecto());
      return;
    }
    // Lo guardado puede haberse editado a mano: manda el estilo del catalogo, no sus variables.
    setEstilo(encontrado);
    aplicarEstiloAlDocumento(encontrado);
  }, []);

  const aplicar = useCallback((siguiente: EstiloApp) => {
    setEstilo(siguiente);
    aplicarEstiloAlDocumento(siguiente);
    guardarSeleccion(siguiente);
  }, []);

  const elegir = useCallback(
    (id: string) => {
      const siguiente = estiloPorId(id) ?? leerEstilosPropios().find((e) => e.id === id);
      if (siguiente) aplicar(siguiente);
    },
    [aplicar],
  );

  const guardarPropio = useCallback(
    (nuevo: EstiloApp): ResultadoGuardado => {
      const r = guardarEstiloPropio(nuevo);
      if (r.ok) {
        setPropios(r.estilos);
        aplicar(nuevo);
      }
      return r;
    },
    [aplicar],
  );

  const borrarPropio = useCallback(
    (id: string) => {
      setPropios(borrarEstiloPropio(id));
      // Si era el que estaba en uso, se vuelve a Noche.
      if (estilo.id === id) {
        const noche = estiloPorDefecto();
        setEstilo(noche);
        aplicarEstiloAlDocumento(noche);
        borrarSeleccion();
      }
    },
    [estilo.id],
  );

  const restablecer = useCallback(() => {
    const noche = estiloPorDefecto();
    setEstilo(noche);
    aplicarEstiloAlDocumento(noche);
    borrarSeleccion();
    // «Borrar mis datos»: los estilos que creó la persona también se van.
    borrarEstilosPropios();
    setPropios([]);
  }, []);

  const valor = useMemo<EstadoEstilo>(
    () => ({
      estilo,
      estilos: [...ESTILOS_INCLUIDOS, ...propios],
      propios,
      elegir,
      guardarPropio,
      borrarPropio,
      restablecer,
    }),
    [estilo, propios, elegir, guardarPropio, borrarPropio, restablecer],
  );

  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useEstilo(): EstadoEstilo {
  const valor = useContext(Contexto);
  if (!valor) throw new Error("useEstilo fuera de <ProveedorEstilo>");
  return valor;
}
