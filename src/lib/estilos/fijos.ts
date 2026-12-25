import type { IdCategoria } from "@/lib/tipos";
import type { Esquema, NivelContraste } from "./tipos";

/**
 * Lo que NINGÚN estilo puede cambiar (ADR-118, ADR-125). Lo define el sistema y solo depende del
 * esquema (claro u oscuro), para que lo importante se reconozca igual en todos los estilos.
 */

/** Botones 105 / 116 / 106: fondo rojo, texto blanco y un borde que los separa del fondo. */
export const EMERGENCIA = {
  fondo: "#b3261e",
  texto: "#ffffff",
  /** Borde sobre esquemas oscuros: claro, para que el rojo no se pierda (en Asfalto el rojo solo da 2.73 contra el fondo). */
  bordeSobreOscuro: "#ffd0cc",
  /** Borde sobre esquemas claros: rojo muy oscuro. */
  bordeSobreClaro: "#6b100b",
} as const;

/** «Hecho»: siempre el mismo verde, con icono o texto al lado (ADR-125). La marca queda para elegir y actuar. */
export const EXITO: Record<Esquema, { color: string; sobre: string }> = {
  oscuro: { color: "#34d399", sobre: "#0a0c0f" },
  claro: { color: "#166854", sobre: "#ffffff" },
};

/** Un color por categoría y por esquema. Formas y colores de las categorías son del sistema. */
export const COLORES_CATEGORIA: Record<Esquema, Record<IdCategoria, string>> = {
  oscuro: {
    actividad_sospechosa: "#ff8f86",
    infraestructura: "#fde047",
    sismo_sentido: "#86c0ff",
  },
  claro: {
    actividad_sospechosa: "#a8201a",
    infraestructura: "#7a4500",
    sismo_sentido: "#1d4ed8",
  },
};

/** En Alto contraste el ámbar de marca es #ffe600: con el amarillo #fde047 se confundirían (ADR-129). */
const CATEGORIAS_ALTO_OSCURO: Record<IdCategoria, string> = {
  ...COLORES_CATEGORIA.oscuro,
  infraestructura: "#ffc24d",
};

export function coloresDeCategoria({ esquema, contraste }: { esquema: Esquema; contraste: NivelContraste }) {
  return esquema === "oscuro" && contraste === "alto" ? CATEGORIAS_ALTO_OSCURO : COLORES_CATEGORIA[esquema];
}
