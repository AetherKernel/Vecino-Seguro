import type { HTMLAttributes, ReactNode } from "react";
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

/**
 * Los dos miden 16 px. «normal» crece arriba y abajo con la letra, pero no a los lados; «chico» no crece,
 * para las tarjetas con mucho texto.
 */
const RELLENOS = { normal: "relleno-lados py-4", chico: "p-[16px]", ninguno: "" } as const;

/** Recuadro con el fondo y el borde del estilo. El relleno va aparte para que no choque con otro. */
export function Tarjeta({
  como: Elemento = "section",
  relleno = "normal",
  className = "",
  ...resto
}: HTMLAttributes<HTMLElement> & {
  como?: "section" | "div" | "ul" | "li" | "details";
  relleno?: keyof typeof RELLENOS;
}) {
  return (
    <Elemento
      {...resto}
      className={["tarjeta", RELLENOS[relleno], className].filter(Boolean).join(" ")}
    />
  );
}

export function TituloSeccion({
  children,
  accion,
  nivel = 2,
  id,
}: {
  children: ReactNode;
  accion?: ReactNode;
  nivel?: 2 | 3;
  id?: string;
}) {
  const Titulo = nivel === 2 ? "h2" : "h3";
  return (
    <div className="mb-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <Titulo id={id} className="etiqueta-seccion">
        {children}
      </Titulo>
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
    <div className="flex flex-wrap items-baseline justify-between gap-x-4 py-2">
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
    exito: "border-exito/35 bg-exito/10 text-exito",
  } as const;

  return (
    // Con letra grande el texto baja debajo del icono en vez de salirse del recuadro.
    <div
      className={`flex flex-wrap items-start gap-2 rounded-tarjeta border p-[16px] text-sm ${clases[tono]}`}
    >
      {icono ? <Icono nombre={icono} className="mt-0.5 h-4 w-4 shrink-0" /> : null}
      <div className="min-w-[min(100%,9rem)] flex-1 text-texto/90 [overflow-wrap:break-word]">
        {children}
      </div>
    </div>
  );
}
