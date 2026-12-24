"use client";

import { Switch } from "@base-ui/react/switch";
import { useId, type ReactNode } from "react";

/**
 * Encendido o apagado (Base UI). Toda la fila es el botón y el texto es su nombre. Apagado va sin
 * relleno y encendido con la marca, para que no dependa solo del color.
 */
export function Interruptor({
  texto,
  detalle,
  activo,
  deshabilitado = false,
  onCambio,
}: {
  texto: ReactNode;
  detalle?: ReactNode;
  activo: boolean;
  deshabilitado?: boolean;
  onCambio: (activo: boolean) => void;
}) {
  const id = useId();
  return (
    <div>
      <Switch.Root
        nativeButton
        render={<button type="button" />}
        checked={activo}
        disabled={deshabilitado}
        onCheckedChange={(v) => onCambio(v)}
        aria-describedby={detalle ? id : undefined}
        className="toque flex w-full items-center justify-between gap-3 py-3 text-left disabled:opacity-60"
      >
        <span className="min-w-0 text-sm leading-relaxed text-texto">{texto}</span>
        <span
          aria-hidden="true"
          className={`flex h-6 w-11 shrink-0 items-center rounded-full border-2 p-0.5 transition ${
            activo ? "border-marca bg-marca" : "border-tenue bg-superficie"
          }`}
        >
          <Switch.Thumb
            className={`h-4 w-4 rounded-full motion-safe:transition-transform duration-(--dur-media) ${
              activo ? "translate-x-5 bg-sobre-marca" : "translate-x-0 bg-tenue"
            }`}
          />
        </span>
      </Switch.Root>
      {detalle ? (
        <p id={id} className="text-xs leading-relaxed text-tenue">
          {detalle}
        </p>
      ) : null}
    </div>
  );
}
