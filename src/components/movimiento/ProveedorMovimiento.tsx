"use client";

import { LazyMotion, MotionConfig } from "motion/react";
import {
  createContext,
  startTransition,
  useContext,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { TRANSICION } from "@/lib/movimiento";

export const MENOS_MOVIMIENTO = "(prefers-reduced-motion: reduce)";

function suscribir(avisar: () => void) {
  const consulta = window.matchMedia(MENOS_MOVIMIENTO);
  consulta.addEventListener("change", avisar);
  return () => consulta.removeEventListener("change", avisar);
}

/** Si la persona pidió menos movimiento en su teléfono o su PC. En el servidor, y al hidratar, se responde que sí. */
function useMenosMovimiento(): boolean {
  return useSyncExternalStore(
    suscribir,
    () => window.matchMedia(MENOS_MOVIMIENTO).matches,
    () => true,
  );
}

/** Espera a que se permita el movimiento: enseguida, o cuando la persona cambie ese ajuste. */
function conPermiso(): Promise<void> {
  if (!window.matchMedia(MENOS_MOVIMIENTO).matches) return Promise.resolve();
  return new Promise((seguir) => {
    const dejar = suscribir(() => {
      if (window.matchMedia(MENOS_MOVIMIENTO).matches) return;
      dejar();
      seguir();
    });
  });
}

/** Espera a que el navegador termine lo urgente: primero la pantalla y sus avisos. */
function enCalma(): Promise<void> {
  return new Promise((seguir) => {
    if (typeof window.requestIdleCallback === "function") {
      window.requestIdleCallback(() => seguir(), { timeout: 1500 });
    } else {
      setTimeout(seguir, 300);
    }
  });
}

const Listo = createContext(false);

/**
 * Motion para toda la app (ADR-143). Con la pantalla viajan solo los componentes `m`; lo que anima
 * (`rasgos.ts`) se descarga después, y nunca si la persona pidió menos movimiento.
 *
 * Por eso ninguna pantalla puede depender de Motion: sin él todo está en su sitio y a la vista, solo
 * que no se mueve. De dónde parte lo que entra lo da `useEntrada`.
 */
export function ProveedorMovimiento({ children }: { children: ReactNode }) {
  const [cargado, setCargado] = useState(false);
  const menosMovimiento = useMenosMovimiento();

  const cargar = async () => {
    await conPermiso();
    await enCalma();
    const { default: rasgos } = await import("./rasgos");
    startTransition(() => setCargado(true));
    return rasgos;
  };

  return (
    <LazyMotion features={cargar} strict>
      <MotionConfig reducedMotion="user" transition={TRANSICION}>
        <Listo.Provider value={cargado && !menosMovimiento}>{children}</Listo.Provider>
      </MotionConfig>
    </LazyMotion>
  );
}

/** Si ya se puede mover algo: Motion está descargado y la persona no pidió menos movimiento. */
export function useMovimiento(): boolean {
  return useContext(Listo);
}

/**
 * El `initial` de lo que entra. Si al montarse Motion todavía no está, es `false` y el elemento sale
 * ya en su sitio: `m` pinta su `initial` tal cual, también en el servidor, y sin Motion que lo anime
 * se quedaría invisible.
 */
export function useEntrada<T>(desde: T): T | false {
  const listo = useMovimiento();
  const [inicial] = useState<T | false>(() => (listo ? desde : false));
  return inicial;
}
