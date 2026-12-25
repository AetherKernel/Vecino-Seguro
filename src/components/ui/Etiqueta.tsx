import type { ReactNode } from "react";

/** Pastilla de estado: dice en qué punto está una pieza, sin ser un botón. */
export function Etiqueta({
  tono,
  titulo,
  children,
}: {
  tono: "simulado" | "listo" | "pendiente";
  titulo?: string;
  children: ReactNode;
}) {
  const clases = {
    // Informa, no advierte: gris, para que el ámbar quede para actuar y avisar (ADR-128).
    simulado: "border-borde bg-superficie-alta text-suave",
    listo: "border-exito/40 bg-exito/10 text-exito",
    pendiente: "border-info/40 bg-info/10 text-info",
  } as const;
  return (
    <span
      title={titulo}
      className={`inline-flex max-w-full shrink-0 items-center gap-1 rounded-[0.875rem] border px-2 py-0.5 text-xs font-semibold uppercase tracking-wide ${clases[tono]}`}
    >
      {children}
    </span>
  );
}
