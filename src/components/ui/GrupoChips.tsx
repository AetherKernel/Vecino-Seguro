import type { ReactNode } from "react";

export interface OpcionChip<V extends string> {
  valor: V;
  texto: ReactNode;
  /** Nombre completo para lectores de pantalla, si el texto va abreviado. */
  nombre?: string;
  /** Explicación corta al pasar el mouse. */
  titulo?: string;
  /** Color propio cuando está activa (las categorías). Sin él, el del tono. */
  color?: string;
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
    marca: "chip-marca border-marca/50 text-marca",
    info: "chip-info border-info/50 text-info",
  }[tono];
  return (
    <div
      role="group"
      aria-label={etiqueta}
      className={`flex gap-1.5 ${desplaza ? "sin-barra-scroll min-w-0 max-w-full overflow-x-auto" : "flex-wrap"} ${className}`}
    >
      {opciones.map((o) => {
        const esActiva = o.valor === valor;
        return (
          <button
            key={o.valor}
            type="button"
            aria-pressed={esActiva}
            onClick={() => (esActiva ? alQuitar?.() : onCambio(o.valor))}
            aria-label={o.nombre}
            title={o.titulo}
            // Media altura mínima (44 px): píldora con un renglón y, con dos, sin curva que pise las letras.
            className={`toque flex items-center justify-center rounded-[22px] border px-3.5 py-1.5 text-xs font-medium transition motion-safe:active:scale-[0.98] ${
              desplaza
                ? // La tira corta lo que sale de ella: el contorno de foco va por dentro del chip. Sobre el
                  // color de una categoría se dibuja con el del texto, que sí contrasta con ese fondo.
                  `shrink-0 whitespace-nowrap focus-visible:-outline-offset-4! ${esActiva && o.color ? "focus-visible:outline-current!" : ""}`
                : "max-w-full"
            } ${esActiva ? (o.color ? "" : activa) : "border-borde bg-superficie text-suave"}`}
            style={
              esActiva && o.color
                ? { backgroundColor: o.color, borderColor: o.color, color: "var(--color-fondo)" }
                : undefined
            }
          >
            {o.texto}
          </button>
        );
      })}
    </div>
  );
}
