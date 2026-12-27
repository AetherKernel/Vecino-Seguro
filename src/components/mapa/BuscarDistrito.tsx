"use client";

import { Combobox } from "@base-ui/react/combobox";
import { useEffect, useMemo, useState } from "react";
import { Icono } from "@/components/ui/Icono";
import { coordenadaDeDistrito, listaDistritos } from "@/lib/zonas";
import type { Coordenada } from "@/lib/tipos";

/**
 * Buscador de distritos del mapa (ADR-120). Usa la lista local de distritos de Lima y Callao
 * (src/lib/zonas.ts): no hay ningún servicio de búsqueda de lugares, así que lo que se escribe
 * no sale del teléfono. Escribir «jesus» encuentra «Jesús María»; las flechas y Enter funcionan
 * igual que en un selector del sistema.
 */
export function BuscarDistrito({
  elegido,
  onElegir,
  onBorrar,
}: {
  /** El distrito que se lee en la caja. Lo lleva quien la usa: al ir a «Mi ubicación» se vacía (V2-110). */
  elegido: string | null;
  onElegir: (distrito: string, centro: Coordenada) => void;
  /** La persona borró a mano lo que había. */
  onBorrar: () => void;
}) {
  const distritos = useMemo(() => listaDistritos(), []);
  const [abierto, setAbierto] = useState(false);

  // Base UI pone un botón invisible «Dismiss» para el lector de pantalla y su texto no se puede
  // cambiar desde fuera: mientras la lista está abierta se lo traduce (V2-013).
  useEffect(() => {
    if (!abierto) return;
    const traducir = () => {
      for (const el of document.querySelectorAll('[aria-label="Dismiss"]')) {
        el.setAttribute("aria-label", "Cerrar la lista de distritos");
      }
    };
    traducir();
    const observador = new MutationObserver(traducir);
    observador.observe(document.body, { childList: true, subtree: true });
    return () => observador.disconnect();
  }, [abierto]);

  return (
    <Combobox.Root
      items={distritos}
      value={elegido}
      onOpenChange={setAbierto}
      onValueChange={(valor) => {
        if (typeof valor !== "string") return onBorrar();
        const centro = coordenadaDeDistrito(valor);
        if (centro) onElegir(valor, centro);
      }}
    >
      <div className="relative">
        <Icono
          nombre="buscar"
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-tenue"
        />
        <Combobox.Input
          aria-label="Buscar un distrito"
          placeholder="Buscar un distrito"
          autoComplete="off"
          className="toque w-full rounded-xl border border-tenue bg-superficie pl-9 pr-3 text-base text-texto placeholder:text-tenue focus-visible:outline focus-visible:outline-2 focus-visible:outline-marca"
        />
      </div>
      <Combobox.Portal>
        <Combobox.Positioner sideOffset={6} className="z-[70] outline-none">
          <Combobox.Popup className="max-h-[min(18rem,var(--available-height))] w-[var(--anchor-width)] overflow-y-auto overscroll-contain rounded-xl border border-borde bg-superficie py-1 shadow-lg">
            <Combobox.Empty className="px-3 py-3 text-sm text-suave empty:hidden">
              No hay un distrito con ese nombre en Lima ni en el Callao.
            </Combobox.Empty>
            <Combobox.List>
              {(distrito: string) => (
                <Combobox.Item
                  key={distrito}
                  value={distrito}
                  className="toque flex cursor-pointer items-center px-3 text-sm text-texto data-[highlighted]:bg-superficie-alta"
                >
                  {distrito}
                </Combobox.Item>
              )}
            </Combobox.List>
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  );
}
