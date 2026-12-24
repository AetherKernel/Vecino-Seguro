"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Botón para una acción que no se deshace (quitar un contacto, dejar de compartir, vaciar):
 * el primer toque no hace nada, solo pregunta; el segundo confirma. Así un toque
 * sin querer no borra nada (V1-012).
 *
 * El foco no se pierde (V1-039): al preguntar va a «No, volver» (la opción segura); al volver,
 * regresa al botón de origen; y al confirmar, como el botón suele desaparecer, pasa al
 * contenido de la página para que el teclado y el lector no vuelvan al inicio.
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
  const botonOrigen = useRef<HTMLButtonElement | null>(null);
  const botonVolver = useRef<HTMLButtonElement | null>(null);
  const huboPregunta = useRef(false);

  useEffect(() => {
    if (preguntando) {
      huboPregunta.current = true;
      botonVolver.current?.focus();
    } else if (huboPregunta.current) {
      huboPregunta.current = false;
      botonOrigen.current?.focus();
    }
  }, [preguntando]);

  if (!preguntando) {
    return (
      <button ref={botonOrigen} type="button" onClick={() => setPreguntando(true)} className={className}>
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
            huboPregunta.current = false;
            setPreguntando(false);
            onConfirmar();
            // El botón de origen puede desaparecer: el foco va al contenido de la página.
            window.setTimeout(() => document.getElementById("contenido")?.focus({ preventScroll: true }), 0);
          }}
          className="toque flex-1 rounded-xl border border-alerta bg-alerta/15 px-3 text-sm font-semibold text-alerta"
        >
          {etiquetaConfirmar}
        </button>
        <button
          ref={botonVolver}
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
