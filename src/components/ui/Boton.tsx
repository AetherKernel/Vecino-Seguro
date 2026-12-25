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

const BASE = "toque items-center justify-center text-center";
/** Al tocarlo se encoge apenas. Lo urgente responde sin transición ni escala (ADR-122). */
const AL_TOCAR = { normal: "transition motion-safe:active:scale-[0.98]", inmediato: "accion-inmediata" };

const VARIANTES: Record<VarianteBoton, string> = {
  primario: "flex gap-2 bg-marca font-semibold text-sobre-marca",
  // El borde es lo que dice que es un botón: `tenue` pasa 3:1 en todos los estilos y `borde` no.
  secundario: "flex gap-2 border border-tenue bg-superficie-alta font-medium text-texto",
  // Lo que borra o denuncia: borde y texto en alerta, sin relleno. El rojo relleno es de emergencia.
  peligro: "flex gap-2 border border-alerta font-semibold text-alerta",
  texto: "inline-flex gap-2 text-xs font-medium text-tenue underline",
  icono: "grid shrink-0 rounded-full text-tenue",
};

/**
 * El relleno de los lados casi no crece con la letra grande, para dejarle el lugar al texto. El de
 * «normal» sí llega a 0,75rem: «Reintentar» da el ancho a la tarjeta de fallo del mapa y a sus tres
 * botones rojos, que al 200 % no pueden encogerse.
 */
const TAMANOS: Record<TamanoBoton, string> = {
  chico: "rounded-xl px-[8px] py-2 text-xs",
  normal: "rounded-xl px-[max(16px,0.75rem)] py-2 text-sm",
  grande: "rounded-xl p-4 text-base",
};

export function clasesDeBoton(
  variante: VarianteBoton = "primario",
  tamano: TamanoBoton = "normal",
  className = "",
  inmediato = false,
): string {
  const conCaja = variante !== "texto" && variante !== "icono";
  return [BASE, AL_TOCAR[inmediato ? "inmediato" : "normal"], VARIANTES[variante], conCaja ? TAMANOS[tamano] : "", className]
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
  inmediato = false,
  disabled,
  type = "button",
  className,
  ...resto
}: ComponentProps<"button"> &
  Apariencia & {
    /** La acción está en curso: se apaga. El texto («Enviando…») lo cambia quien lo usa. */
    cargando?: boolean;
    /** Para lo urgente (publicar, reintentar): solo cambia el brillo, sin esperar a nada. */
    inmediato?: boolean;
  }) {
  // El grande suele decir por qué está apagado: gris y legible, no translúcido (V1-034).
  const apagado =
    tamano === "grande"
      ? "disabled:bg-superficie-alta disabled:text-tenue"
      : "disabled:opacity-50";
  return (
    <button
      {...resto}
      type={type}
      disabled={disabled || cargando}
      className={clasesDeBoton(
        variante,
        tamano,
        [apagado, cargando && "cursor-progress", className].filter(Boolean).join(" "),
        inmediato,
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
