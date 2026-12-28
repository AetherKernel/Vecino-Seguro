import type { PasoReporte } from "./flujo-reporte";
import type { VentanaConHistorial } from "./mapa/enlace";

const MARCA = "vsPasoReporte";

export type AlVolverAtras = "al_paso_1" | "empezar_de_nuevo" | "quedarse" | null;

/** Qué hace el «Atrás» del teléfono según en qué paso de Reportar se está (ADR-159). */
export function alVolverAtras(paso: PasoReporte, publicado: boolean): AlVolverAtras {
  if (paso === "detalle") return "al_paso_1";
  if (paso === "enviando") return "quedarse";
  if (paso === "resultado") return publicado ? "empezar_de_nuevo" : "al_paso_1";
  return null;
}

export interface AtrasDeReporte {
  /**
   * Deja una entrada encima de la pantalla, para que «Atrás» tenga a dónde volver sin salir de Reportar.
   * Un turno después: al cargar directo en el paso 2, Next todavía no anotó la suya. Devuelve cómo anularlo.
   */
  entrar: () => () => void;
  /** Se volvió al paso 1 desde la pantalla: la entrada sobra. */
  salir: () => void;
  soltar: () => void;
}

export function crearAtrasDeReporte(
  ventana: VentanaConHistorial,
  alMoverse: (hacia: "atras" | "adelante") => void,
): AtrasDeReporte {
  const { history: historial, location: direccion } = ventana;
  const ruta = direccion.pathname;
  const marcada = () => Boolean((historial.state as Record<string, unknown> | null)?.[MARCA]);
  const alNavegar = () => {
    if (direccion.pathname === ruta) alMoverse(marcada() ? "adelante" : "atras");
  };

  ventana.addEventListener("popstate", alNavegar);
  return {
    entrar: () => {
      const turno = setTimeout(() => {
        if (!marcada()) historial.pushState({ [MARCA]: true }, "");
      }, 0);
      return () => clearTimeout(turno);
    },
    salir: () => {
      if (marcada()) historial.back();
    },
    soltar: () => ventana.removeEventListener("popstate", alNavegar),
  };
}
