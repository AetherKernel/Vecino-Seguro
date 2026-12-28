import type { VentanaConHistorial } from "./mapa/enlace";

/**
 * La ficha abierta en Cuenta es una entrada del historial: «Atrás» la cierra en vez de salir de la pantalla
 * (V2-131, ADR-150). La dirección no cambia, porque es un reporte propio y no se comparte desde ahí: el id va en el
 * estado de la entrada.
 */
const FICHA = "fichaAbierta";

export function idDeFicha(estado: unknown): string | null {
  if (typeof estado !== "object" || estado === null) return null;
  const id = (estado as Record<string, unknown>)[FICHA];
  return typeof id === "string" ? id : null;
}

export interface FichaEnHistorial {
  /** La ficha abierta, o `null` al cerrarla. */
  poner: (id: string | null) => void;
  soltar: () => void;
}

/** `alIr`: «Atrás» o «Adelante» llevaron a otra ficha, o a ninguna. */
export function crearFichaEnHistorial(
  ventana: VentanaConHistorial,
  alIr: (id: string | null) => void,
): FichaEnHistorial {
  const { history: historial, location: direccion } = ventana;
  const ruta = direccion.pathname;
  let abierta = idDeFicha(historial.state);
  /** Se pidió volver y el navegador todavía no llega. */
  let volviendo = false;

  const poner = (id: string | null) => {
    abierta = id;
    if (volviendo) return;
    const anotada = idDeFicha(historial.state);
    if (anotada === id) return;
    if (id === null) {
      volviendo = true;
      historial.back();
    } else if (anotada === null) historial.pushState({ [FICHA]: id }, "");
    else historial.replaceState({ [FICHA]: id }, "");
  };

  const alMoverse = () => {
    const pedido = volviendo;
    volviendo = false;
    if (direccion.pathname !== ruta) return;
    // Se abrió otra mientras se volvía: esa es la que vale.
    if (pedido) poner(abierta);
    else {
      abierta = idDeFicha(historial.state);
      alIr(abierta);
    }
  };

  ventana.addEventListener("popstate", alMoverse);
  return { poner, soltar: () => ventana.removeEventListener("popstate", alMoverse) };
}
