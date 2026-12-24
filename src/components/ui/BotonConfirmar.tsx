"use client";

import { useState } from "react";

/**
 * Botón para una acción que no se deshace (quitar un contacto, dejar de compartir, vaciar):
 * el primer toque no hace nada, solo pregunta; el segundo confirma. Así un toque
 * sin querer no borra nada (V1-012).
 */
export function BotonConfirmar({
  etiqueta,
  pregunta,
  etiquetaConfirmar,
  onConfirmar,
  className,
}: {
  etiqueta: string;
  pregunta: string;
  etiquetaConfirmar: string;
  onConfirmar: () => void;
  className: string;
}) {
  const [preguntando, setPreguntando] = useState(false);

  if (!preguntando) {
    return (
      <button type="button" onClick={() => setPreguntando(true)} className={className}>
        {etiqueta}
      </button>
    );
  }

  return (
    <div role="alert" className="w-full space-y-2">
      <p className="text-sm text-texto">{pregunta}</p>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => {
            setPreguntando(false);
            onConfirmar();
          }}
          className="toque flex-1 rounded-xl border border-alerta bg-alerta/15 px-3 text-sm font-semibold text-alerta"
        >
          {etiquetaConfirmar}
        </button>
        <button
          type="button"
          onClick={() => setPreguntando(false)}
          className="toque flex-1 rounded-xl border border-borde bg-superficie-alta px-3 text-sm font-medium text-texto"
        >
          No, volver
        </button>
      </div>
    </div>
  );
}
