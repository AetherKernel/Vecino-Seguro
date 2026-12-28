"use client";

import { useId, type ReactNode } from "react";

/**
 * Encendido o apagado, con un botón nativo (ADR-123). Toda la fila es el botón y el texto es su
 * nombre. Apagado va sin relleno y encendido con la marca, para que no dependa solo del color.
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
      <button
        type="button"
        role="switch"
        aria-checked={activo}
        disabled={deshabilitado}
        onClick={() => onCambio(!activo)}
        aria-describedby={detalle ? id : undefined}
        className="toque flex w-full flex-wrap items-center gap-x-3 gap-y-2 py-3 text-left disabled:opacity-60"
      >
        {/* Con letra grande el interruptor baja: al lado, las palabras largas se partían (V2-141). */}
        <span className="min-w-0 flex-1 basis-[min(100%,8.5rem)] text-sm leading-relaxed text-texto">{texto}</span>
        <span
          aria-hidden="true"
          className={`ml-auto flex h-6 w-11 shrink-0 items-center rounded-full border-2 p-0.5 transition ${
            activo ? "border-marca bg-marca" : "border-tenue bg-superficie"
          }`}
        >
          <span
            className={`h-4 w-4 rounded-full motion-safe:transition-transform duration-(--dur-media) ${
              activo ? "translate-x-5 bg-sobre-marca" : "translate-x-0 bg-tenue"
            }`}
          />
        </span>
      </button>
      {detalle ? (
        <p id={id} className="text-xs leading-relaxed text-tenue">
          {detalle}
        </p>
      ) : null}
    </div>
  );
}
