import type { CSSProperties, ReactNode } from "react";
import { Icono, type NombreIcono } from "./Icono";

export interface OpcionChip<V extends string> {
  valor: V;
  texto: ReactNode;
  /** Nombre completo para lectores de pantalla, si el texto va abreviado. */
  nombre?: string;
  /** Explicación corta al pasar el mouse. */
  titulo?: string;
  /** Las categorías: su color fijo, siempre con su icono. Sin él, el del tono. */
  categoria?: { color: string; icono: NombreIcono };
}

/**
 * Elegir una sola opción entre pocas con botones nativos (ADR-123): a cada una se llega con Tab.
 * Tocar la que ya está activa no la quita, para que nunca quede vacío por accidente, salvo que se
 * diga qué hacer con `alQuitar`.
 *
 * Los activos llevan `chip-*`: ponen la superficie opaca debajo del tinte, así se leen sobre el mapa.
 */
export function GrupoChips<V extends string>({
  etiqueta,
  opciones,
  valor,
  onCambio,
  alQuitar,
  tono = "marca",
  desplaza = false,
  className = "",
}: {
  etiqueta: string;
  opciones: readonly OpcionChip<V>[];
  valor: V | null;
  onCambio: (valor: V) => void;
  alQuitar?: () => void;
  tono?: "marca" | "info";
  /** En una sola tira que se arrastra; si no, los que no caben bajan de renglón. */
  desplaza?: boolean;
  className?: string;
}) {
  const activa = {
    marca: "chip-marca border-marca text-marca",
    info: "chip-info border-info text-info",
  }[tono];
  return (
    <div
      role="group"
      aria-label={etiqueta}
      className={`flex gap-2 ${desplaza ? "sin-barra-scroll min-w-0 max-w-full overflow-x-auto" : "flex-wrap"} ${className}`}
    >
      {opciones.map((o) => {
        const esActiva = o.valor === valor;
        return (
          <button
            key={o.valor}
            type="button"
            aria-pressed={esActiva}
            // Con teclado, la tira se corre hasta que se vea entero (V2-085). Con el dedo no: se movería al tocar.
            onFocus={
              desplaza
                ? ({ currentTarget: chip }) => {
                    if (chip.matches(":focus-visible")) chip.scrollIntoView({ block: "nearest", inline: "center" });
                  }
                : undefined
            }
            onClick={() => (esActiva ? alQuitar?.() : onCambio(o.valor))}
            aria-label={o.nombre}
            title={o.titulo}
            // Media altura mínima (44 px): píldora con un renglón y, con dos, sin curva que pise las letras.
            className={`toque flex items-center justify-center rounded-[22px] border px-[16px] py-[8px] text-xs font-medium transition motion-safe:active:scale-[0.98] ${
              desplaza
                ? // La tira corta lo que sale de ella: el contorno de foco va por dentro del chip.
                  "shrink-0 whitespace-nowrap focus-visible:-outline-offset-4!"
                : "max-w-full"
            } ${esActiva ? (o.categoria ? "chip-tipo text-texto" : activa) : "border-tenue bg-superficie text-suave"}`}
            style={
              esActiva && o.categoria
                ? ({ "--color-chip": o.categoria.color, borderColor: o.categoria.color } as CSSProperties)
                : undefined
            }
          >
            {o.categoria ? (
              <span className="mr-2 shrink-0" style={{ color: o.categoria.color }}>
                <Icono nombre={o.categoria.icono} className="h-4 w-4" />
              </span>
            ) : null}
            {o.texto}
          </button>
        );
      })}
    </div>
  );
}
