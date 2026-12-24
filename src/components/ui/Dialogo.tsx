"use client";

import { Dialog } from "@base-ui/react/dialog";
import type { ReactNode } from "react";
import { FilaBotones } from "./Boton";

/**
 * Ventana centrada (Base UI): atrapa el foco, cierra con Escape y lo devuelve a donde estaba.
 *
 * `confirmar` pide una respuesta: tocar fuera no la cierra. `informar` sí. Quien la usa la deja
 * siempre montada y cambia `abierto`, para que se vea también al cerrar.
 */
export function Dialogo({
  abierto,
  onCerrar,
  titulo,
  tipo = "informar",
  acciones,
  children,
}: {
  abierto: boolean;
  onCerrar: () => void;
  titulo: string;
  tipo?: "informar" | "confirmar";
  /** Los `Boton` del pie. Siempre hay al menos uno: no todos encuentran Escape. */
  acciones: ReactNode;
  children: ReactNode;
}) {
  return (
    <Dialog.Root
      open={abierto}
      onOpenChange={(a) => {
        if (!a) onCerrar();
      }}
      disablePointerDismissal={tipo === "confirmar"}
    >
      <Dialog.Portal>
        <Dialog.Backdrop className="hoja-fondo" />
        <Dialog.Viewport className="fixed inset-0 z-[60] grid place-items-center overflow-y-auto p-4">
          <Dialog.Popup
            role={tipo === "confirmar" ? "alertdialog" : "dialog"}
            className="dialogo-popup tarjeta w-full max-w-sm space-y-3 p-4 outline-none"
          >
            <Dialog.Title className="text-base font-semibold text-texto">{titulo}</Dialog.Title>
            <Dialog.Description render={<div />} className="text-sm leading-relaxed text-suave">
              {children}
            </Dialog.Description>
            <FilaBotones>{acciones}</FilaBotones>
          </Dialog.Popup>
        </Dialog.Viewport>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
