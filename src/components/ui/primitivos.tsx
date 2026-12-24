import type { ReactNode } from "react";
import { Etiqueta } from "./Etiqueta";
import { Icono, type NombreIcono } from "./Icono";

/**
 * Piezas visuales compartidas. Sin estado y sin logica de negocio.
 */

/**
 * ADR-007: todo lo que no hace de verdad lo que aparenta lleva esta etiqueta,
 * dentro del producto y no solo en el pitch.
 */
export function EtiquetaSimulado({ titulo }: { titulo?: string }) {
  return (
    <Etiqueta
      tono="simulado"
      titulo={titulo ?? "Esta pieza aún no está conectada a un servicio real"}
    >
      Simulado
    </Etiqueta>
  );
}

const ESTADOS = {
  listo: { tono: "listo", texto: "Listo" },
  simulado: { tono: "simulado", texto: "Simulado" },
  "pendiente-equipo": { tono: "pendiente", texto: "Pendiente de despliegue" },
} as const;

export function EtiquetaEstado({ estado }: { estado: keyof typeof ESTADOS }) {
  const { tono, texto } = ESTADOS[estado];
  return <Etiqueta tono={tono}>{texto}</Etiqueta>;
}

export function Tarjeta({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return <section className={`tarjeta p-4 ${className}`}>{children}</section>;
}

export function TituloSeccion({
  children,
  accion,
}: {
  children: ReactNode;
  accion?: ReactNode;
}) {
  return (
    <div className="mb-2 flex items-center justify-between gap-3">
      <h2 className="etiqueta-seccion">{children}</h2>
      {accion}
    </div>
  );
}

export function Dato({
  etiqueta,
  valor,
  mono = false,
}: {
  etiqueta: string;
  valor: ReactNode;
  mono?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-3 py-1.5">
      <span className="text-xs text-tenue">{etiqueta}</span>
      {/* Baja de renglón solo si su palabra más larga no cabe al lado: letra al 200 % (V2-042). */}
      <span className={`min-w-0 grow basis-[min-content] break-words text-right text-sm text-texto ${mono ? "font-mono text-xs" : ""}`}>
        {valor}
      </span>
    </div>
  );
}

export function Aviso({
  tono = "info",
  icono,
  children,
}: {
  tono?: "info" | "alerta" | "exito";
  icono?: NombreIcono;
  children: ReactNode;
}) {
  const clases = {
    info: "border-info/30 bg-info/8 text-info",
    alerta: "border-alerta/35 bg-alerta/10 text-alerta",
    exito: "border-marca/35 bg-marca/10 text-marca",
  } as const;

  return (
    // Con letra grande el texto baja debajo del icono en vez de salirse del recuadro.
    <div
      className={`flex flex-wrap items-start gap-2.5 rounded-xl border p-3 text-sm ${clases[tono]}`}
    >
      {icono ? <Icono nombre={icono} className="mt-0.5 h-4 w-4 shrink-0" /> : null}
      <div className="min-w-[min(100%,9rem)] flex-1 text-texto/90 [overflow-wrap:break-word]">
        {children}
      </div>
    </div>
  );
}
