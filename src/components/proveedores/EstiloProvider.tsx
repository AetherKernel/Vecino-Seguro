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
  /** Estilos que se pueden elegir. */
  estilos: readonly EstiloApp[];
  elegir: (id: string) => void;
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

  // Al hidratar: lo guardado manda, pero solo si sigue siendo un estilo valido.
  useEffect(() => {
    const guardado = leerSeleccion();
    if (!guardado) return;
    const encontrado = estiloPorId(guardado.id);
    if (!encontrado) {
      borrarSeleccion();
      aplicarEstiloAlDocumento(estiloPorDefecto());
      return;
    }
    // Lo guardado puede haberse editado a mano: manda el estilo del catalogo, no sus variables.
    setEstilo(encontrado);
    aplicarEstiloAlDocumento(encontrado);
  }, []);

  const elegir = useCallback((id: string) => {
    const siguiente = estiloPorId(id);
    if (!siguiente) return;
    setEstilo(siguiente);
    aplicarEstiloAlDocumento(siguiente);
    guardarSeleccion(siguiente);
  }, []);

  const restablecer = useCallback(() => {
    const noche = estiloPorDefecto();
    setEstilo(noche);
    aplicarEstiloAlDocumento(noche);
    borrarSeleccion();
  }, []);

  const valor = useMemo<EstadoEstilo>(
    () => ({ estilo, estilos: ESTILOS_INCLUIDOS, elegir, restablecer }),
    [estilo, elegir, restablecer],
  );

  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useEstilo(): EstadoEstilo {
  const valor = useContext(Contexto);
  if (!valor) throw new Error("useEstilo fuera de <ProveedorEstilo>");
  return valor;
}
