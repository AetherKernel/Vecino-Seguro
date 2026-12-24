import type { ComponentProps, ReactNode } from "react";

/**
 * El botón de la app. Sin estado: sirve en servidor y cliente. El enlace con el mismo aspecto está en
 * `BotonEnlace.tsx`, aparte, para que un panel sin enlaces no descargue `next/link`.
 *
 * `className` es solo para colocarlo (ancho, márgenes, crecer en una fila): color, relleno y letra
 * salen de la variante. Las llamadas al 105, 116 y 106 no pasan por aquí: usan `BotonEmergencia`.
 */
export type VarianteBoton = "primario" | "secundario" | "peligro" | "texto" | "icono";
export type TamanoBoton = "chico" | "normal" | "grande";

const BASE =
  "toque items-center justify-center text-center transition motion-safe:active:scale-[0.98] disabled:opacity-50";

const VARIANTES: Record<VarianteBoton, string> = {
  primario: "flex gap-2 bg-marca font-semibold text-sobre-marca",
  secundario: "flex gap-2 border border-borde bg-superficie-alta font-medium text-texto",
  // Lo que borra o denuncia: borde y texto en alerta, sin relleno. El rojo relleno es de emergencia.
  peligro: "flex gap-2 border border-alerta font-semibold text-alerta",
  texto: "inline-flex gap-1.5 text-xs font-medium text-tenue underline",
  icono: "grid shrink-0 rounded-full text-tenue",
};

const TAMANOS: Record<TamanoBoton, string> = {
  chico: "rounded-xl px-3 text-xs",
  normal: "rounded-xl px-3 py-2.5 text-sm",
  grande: "rounded-2xl px-4 py-4 text-base shadow-lg shadow-marca/20",
};

export function clasesDeBoton(
  variante: VarianteBoton = "primario",
  tamano: TamanoBoton = "normal",
  className = "",
): string {
  const conCaja = variante !== "texto" && variante !== "icono";
  return [BASE, VARIANTES[variante], conCaja ? TAMANOS[tamano] : "", className]
    .filter(Boolean)
    .join(" ");
}

/** Un botón que es solo un icono necesita su nombre: sin `aria-label` no compila. */
export type Apariencia =
  | { variante: "icono"; tamano?: never; "aria-label": string }
  | { variante?: Exclude<VarianteBoton, "icono">; tamano?: TamanoBoton };

export function Boton({
  variante,
  tamano,
  cargando = false,
  disabled,
  type = "button",
  className,
  ...resto
}: ComponentProps<"button"> &
  Apariencia & {
    /** La acción está en curso: se apaga. El texto («Enviando…») lo cambia quien lo usa. */
    cargando?: boolean;
  }) {
  return (
    <button
      {...resto}
      type={type}
      disabled={disabled || cargando}
      className={clasesDeBoton(
        variante,
        tamano,
        [cargando && "cursor-progress", className].filter(Boolean).join(" "),
      )}
    />
  );
}

/**
 * Dos o más botones en fila. Si sus textos no caben (letra grande), bajan de renglón enteros en vez
 * de salirse del botón.
 */
export function FilaBotones({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return <div className={`flex flex-wrap gap-2 *:flex-auto ${className}`}>{children}</div>;
}
