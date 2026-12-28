import type { CSSProperties } from "react";
import { Contador } from "@/components/movimiento/Contador";
import { GrupoConSeleccion, MarcaDeSeleccion, Visto } from "@/components/movimiento/Seleccion";
import { Icono, type NombreIcono } from "./Icono";

export interface OpcionChip<V extends string> {
  valor: V;
  texto: string;
  /** Cuántos hay: va entre paréntesis después del texto y del nombre. Sin saberlo, no se pone. */
  cuenta?: number;
  /** Nombre completo para lectores de pantalla, si el texto va abreviado. */
  nombre?: string;
  /** Explicación corta al pasar el mouse. */
  titulo?: string;
  /** Las categorías: su color fijo, siempre con su icono. Sin él, el del tono. */
  categoria?: { color: string; icono: NombreIcono };
}

const TONOS = {
  marca: { marca: "chip-marca border-marca", texto: "text-marca" },
  info: { marca: "chip-info border-info", texto: "text-info" },
};

/** Al abrirse el hueco del visto, el icono va a un lado y el texto al otro: el chip mide siempre lo mismo. */
const SE_CORRE = "transition-[translate] duration-(--dur-media)";

/**
 * Elegir una sola opción entre pocas con botones nativos (ADR-123): a cada una se llega con Tab.
 * Tocar la que ya está activa no la quita, para que nunca quede vacío por accidente, salvo que se
 * diga qué hacer con `alQuitar`.
 *
 * Todos los chips tienen el mismo fondo y borde; encima, el elegido lleva la marca, que se desliza de uno
 * a otro. Sus clases `chip-*` ponen la superficie opaca debajo del tinte, así se leen sobre el mapa. Por
 * capas: fondo de los chips, marca (`z-1`) y contenido (`z-2`), para que al pasar no tape ningún texto.
 */
export function GrupoChips<V extends string>({
  etiqueta,
  opciones,
  valor,
  onCambio,
  alQuitar,
  tono = "marca",
  visto = false,
  desplaza = false,
  className = "",
}: {
  etiqueta: string;
  opciones: readonly OpcionChip<V>[];
  valor: V | null;
  onCambio: (valor: V) => void;
  alQuitar?: () => void;
  tono?: "marca" | "info";
  /** El elegido lleva un visto además del color. */
  visto?: boolean;
  /** En una sola tira que se arrastra; si no, los que no caben bajan de renglón. */
  desplaza?: boolean;
  className?: string;
}) {
  return (
    <GrupoConSeleccion
      etiqueta={etiqueta}
      elegido={valor}
      desplaza={desplaza}
      className={`isolate flex gap-2 ${desplaza ? "sin-barra-scroll min-w-0 max-w-full overflow-x-auto motion-safe:scroll-smooth" : "flex-wrap"} ${className}`}
    >
      {opciones.map((o) => {
        const esActiva = o.valor === valor;
        const conVisto = visto && esActiva;
        const cuenta = o.cuenta === undefined ? "" : ` (${o.cuenta})`;
        // El número va en su propia caja y sin esto se leería con espacios: «Todo ( 3 )».
        const nombre = o.nombre || cuenta ? `${o.nombre ?? o.texto}${cuenta}` : undefined;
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
            aria-label={nombre}
            title={o.titulo}
            // Media altura mínima (44 px): píldora con un renglón y, con dos, sin curva que pise las letras.
            className={`toque relative flex items-center justify-center rounded-[22px] border border-tenue bg-superficie py-[8px] text-xs font-medium transition motion-safe:active:scale-[0.98] ${
              // 0,5625rem es la mitad de lo que ocupa el visto: los dos lados se la ceden.
              visto ? "px-[calc(9px+0.5625rem)]" : "px-[16px]"
            } ${
              desplaza
                ? // La tira corta lo que sale de ella: el contorno de foco va por dentro del chip.
                  "shrink-0 whitespace-nowrap focus-visible:-outline-offset-4!"
                : "max-w-full"
            } ${esActiva ? `z-1 ${o.categoria ? "text-texto" : TONOS[tono].texto}` : "text-suave"}`}
          >
            {esActiva ? (
              <MarcaDeSeleccion
                de={o.valor}
                className={o.categoria ? "chip-tipo" : TONOS[tono].marca}
                style={
                  o.categoria
                    ? ({ "--color-chip": o.categoria.color, borderColor: o.categoria.color } as CSSProperties)
                    : undefined
                }
              />
            ) : null}
            {o.categoria ? (
              <span
                className={`relative z-2 mr-2 shrink-0 ${SE_CORRE} ${conVisto ? "-translate-x-[0.5625rem]" : ""}`}
                style={{ color: o.categoria.color }}
              >
                <Icono nombre={o.categoria.icono} className="h-4 w-4" />
              </span>
            ) : null}
            {conVisto ? <Visto className={o.categoria ? "left-[calc(9px+1.5rem)]" : "left-[9px]"} /> : null}
            <span className={`relative z-2 ${SE_CORRE} ${conVisto ? "translate-x-[0.5625rem]" : ""}`}>
              {o.texto}
              {o.cuenta === undefined ? null : (
                <>
                  {" "}
                  {/* Con letra grande el número baja entero, no «(» arriba y «56)» abajo. */}
                  <span className="whitespace-nowrap">
                    (<Contador valor={o.cuenta} />)
                  </span>
                </>
              )}
            </span>
          </button>
        );
      })}
    </GrupoConSeleccion>
  );
}
