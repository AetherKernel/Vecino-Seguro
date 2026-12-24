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
    simulado: "border-ambar/40 bg-ambar/10 text-ambar",
    listo: "border-marca/40 bg-marca/10 text-marca",
    pendiente: "border-info/40 bg-info/10 text-info",
  } as const;
  return (
    <span
      title={titulo}
      className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold uppercase tracking-wide ${clases[tono]}`}
    >
      {children}
    </span>
  );
}
