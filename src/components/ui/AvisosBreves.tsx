"use client";

import { Toast } from "@base-ui/react/toast";
import { Icono } from "@/components/ui/Icono";
import { createContext, useContext, useMemo, useRef, type ReactNode } from "react";

/**
 * Avisos breves («Estilo guardado en este teléfono»), con Base UI (ADR-120). Se anuncian a los
 * lectores de pantalla, se cierran solos y se pueden descartar. Solo existe donde se monta el
 * proveedor (Cuenta y, al cerrar sesión, `AvisoDeSalida`, que se carga aparte): el resto de la app no descarga
 * este código.
 */

type Avisar = (texto: string) => void;
const sinProveedor: Avisar = () => undefined;
const Contexto = createContext<Avisar>(sinProveedor);

/** `avisar("texto")`. Sin proveedor no hace nada: un aviso breve nunca es la única señal. */
export function useAvisoBreve(): Avisar {
  return useContext(Contexto);
}

function Puente({ children }: { children: ReactNode }) {
  const gestor = Toast.useToastManager();
  const ref = useRef(gestor);
  ref.current = gestor;
  const avisar = useMemo<Avisar>(
    () => (texto) => {
      // Siempre el mismo id: el aviso nuevo sustituye al anterior y su tiempo vuelve a empezar. Con ids
      // distintos, al cerrar el nuevo reaparecía el viejo, ya falso (V2-040).
      ref.current.add({ id: "aviso-breve", title: texto });
    },
    [],
  );
  return <Contexto.Provider value={avisar}>{children}</Contexto.Provider>;
}

function Lista() {
  const { toasts } = Toast.useToastManager();
  return toasts.map((aviso) => (
    <Toast.Root
      key={aviso.id}
      toast={aviso}
      className="aviso-breve tarjeta pointer-events-auto absolute inset-x-0 bottom-0 flex items-center gap-3 px-4 py-3 text-sm text-texto max-[14rem]:gap-1 max-[14rem]:px-2 max-[14rem]:py-1.5 max-[14rem]:text-xs"
    >
      <Toast.Title className="min-w-0 flex-1 font-medium" />
      <Toast.Close
        aria-label="Cerrar aviso"
        className="toque -mr-2 shrink-0 rounded-lg px-3 text-xs font-semibold text-suave focus-visible:outline focus-visible:outline-2 focus-visible:outline-marca max-[14rem]:mr-0 max-[14rem]:px-0"
      >
        {/* Con letra muy grande el botón dejaba una columna angosta y el aviso tapaba la pantalla (V2-123). */}
        <span className="max-[14rem]:hidden">Listo</span>
        <Icono nombre="cerrar" className="hidden h-5 w-5 max-[14rem]:block" />
      </Toast.Close>
    </Toast.Root>
  ));
}

export function AvisosBreves({ children }: { children: ReactNode }) {
  return (
    <Toast.Provider limit={1} timeout={3500}>
      <Puente>{children}</Puente>
      <Toast.Portal>
        {/* El contenedor es una franja fija que existe aunque no haya avisos: no recibe toques (los enlaces del
            pie quedaban tapados, V2-038); cada aviso sí. Desde `md` se centra en el contenido, no en la
            ventana: a la izquierda está la barra lateral (15 rem). */}
        <Toast.Viewport
          aria-label="Avisos"
          className="pointer-events-none fixed inset-x-4 max-[14rem]:inset-x-2 lateral:left-64 bottom-[calc(var(--alto-barra,4.25rem)+1.25rem)] z-[90] mx-auto h-16 max-w-md"
        >
          <Lista />
        </Toast.Viewport>
      </Toast.Portal>
    </Toast.Provider>
  );
}
