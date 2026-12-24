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
import {
  borrarSeleccion,
  guardarSeleccion,
  leerSeleccion,
  ponerAlDiaSeleccion,
  seleccionIlegible,
} from "@/lib/estilos/almacen";
import { ESTILOS_INCLUIDOS, estiloPorDefecto, estiloPorId } from "@/lib/estilos/catalogo";
import { borrarEstilosPropios, hayEstilosPropios } from "@/lib/estilos/claves";
import type { EstiloApp } from "@/lib/estilos/tipos";
import { variablesCompletas } from "@/lib/estilos/variables";

/**
 * Estilo activo de la app (ADR-118). El primer pintado lo resuelve public/aplicar-estilo.js
 * antes de hidratar; este proveedor lo toma como fuente de verdad en cuanto hidrata:
 * re-valida lo guardado (si no pasa, vuelve al de fábrica y lo borra), reaplica las variables y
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
  /**
   * El editor guardó o borró estilos propios (ya validados por `src/lib/estilos/propios.ts`, que
   * se descarga solo al abrir el editor): aquí se actualiza la lista y, si se pasa `activar`, se
   * usa ese estilo. Si el que estaba en uso ya no está en la lista, se vuelve al de fábrica.
   */
  actualizarPropios: (lista: readonly EstiloApp[], activar?: EstiloApp) => void;
  /** Vuelve al de fábrica y olvida lo guardado («Borrar mis datos»). */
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
    const guardado = leerSeleccion();
    const incluido = guardado ? estiloPorId(guardado.id) : undefined;
    if (guardado && incluido) {
      // Lo guardado puede haberse editado a mano: manda el estilo del catalogo, no sus variables.
      setEstilo(incluido);
      aplicarEstiloAlDocumento(incluido);
      ponerAlDiaSeleccion(incluido, guardado);
    } else if (seleccionIlegible() || (guardado && !hayEstilosPropios())) {
      borrarSeleccion();
      aplicarEstiloAlDocumento(estiloPorDefecto());
    }
    // Los estilos propios (y su validador) se descargan solo si la persona tiene alguno: la
    // mayoría de las visitas no pagan ese código.
    if (!hayEstilosPropios()) return;
    let cancelado = false;
    void import("@/lib/estilos/propios").then(({ leerEstilosPropios }) => {
      if (cancelado) return;
      const guardados = leerEstilosPropios();
      setPropios(guardados);
      if (!guardado || incluido) return;
      const propio = guardados.find((e) => e.id === guardado.id);
      if (propio) {
        setEstilo(propio);
        aplicarEstiloAlDocumento(propio);
      } else {
        borrarSeleccion();
        aplicarEstiloAlDocumento(estiloPorDefecto());
      }
    });
    return () => {
      cancelado = true;
    };
  }, []);

  const aplicar = useCallback((siguiente: EstiloApp) => {
    setEstilo(siguiente);
    aplicarEstiloAlDocumento(siguiente);
    guardarSeleccion(siguiente);
  }, []);

  const elegir = useCallback(
    (id: string) => {
      const siguiente = estiloPorId(id) ?? propios.find((e) => e.id === id);
      if (siguiente) aplicar(siguiente);
    },
    [aplicar, propios],
  );

  const actualizarPropios = useCallback(
    (lista: readonly EstiloApp[], activar?: EstiloApp) => {
      setPropios([...lista]);
      if (activar) {
        aplicar(activar);
      } else if (estilo.id.startsWith("propio-") && !lista.some((e) => e.id === estilo.id)) {
        // El que estaba en uso se borró: se vuelve al de fábrica.
        const deFabrica = estiloPorDefecto();
        setEstilo(deFabrica);
        aplicarEstiloAlDocumento(deFabrica);
        borrarSeleccion();
      }
    },
    [aplicar, estilo.id],
  );

  const restablecer = useCallback(() => {
    const deFabrica = estiloPorDefecto();
    setEstilo(deFabrica);
    aplicarEstiloAlDocumento(deFabrica);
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
      actualizarPropios,
      restablecer,
    }),
    [estilo, propios, elegir, actualizarPropios, restablecer],
  );

  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useEstilo(): EstadoEstilo {
  const valor = useContext(Contexto);
  if (!valor) throw new Error("useEstilo fuera de <ProveedorEstilo>");
  return valor;
}
