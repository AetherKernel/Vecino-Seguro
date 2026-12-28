/**
 * El aviso abierto en el Mapa va en la dirección, `/mapa?aviso=ID`: «Atrás» lo cierra en cualquier navegador y
 * se puede mandar a otra persona (ADR-150). Sin React: el historial se recibe, para poder probarlo.
 */

const RUTA = "/mapa";
const PARAMETRO = "aviso";
/** En el estado de la entrada: la que está debajo es el Mapa sin aviso, y «Atrás» lleva ahí. */
const ENCIMA = "avisoEncimaDelMapa";
/** Más largo que cualquier id de la app: lo que se pase no es un aviso. */
const LARGO_MAXIMO = 80;

/** El aviso que pide la dirección, o `null`. */
export function idDeEnlace(busqueda: string): string | null {
  const id = new URLSearchParams(busqueda).get(PARAMETRO)?.trim();
  return id && id.length <= LARGO_MAXIMO ? id : null;
}

export const rutaDeAviso = (id: string): string => `${RUTA}?${PARAMETRO}=${encodeURIComponent(id)}`;

/** La misma dirección sin decir qué aviso se mira: así va a las estadísticas de visitas. */
export function sinAviso(direccion: string): string {
  const url = new URL(direccion);
  url.searchParams.delete(PARAMETRO);
  return url.toString();
}

/** Si esta entrada la puso el Mapa al abrir un aviso. Si no, se llegó con un enlace. */
export function abiertoDesdeElMapa(estado: unknown): boolean {
  return typeof estado === "object" && estado !== null && (estado as Record<string, unknown>)[ENCIMA] === true;
}

export type PasoDeHistorial = "nada" | "agregar" | "cambiar" | "volver" | "quitar";

/**
 * Qué hacer con el historial para que diga lo que se ve. Con cinco avisos seguidos hay una sola entrada: el
 * primero la agrega y los demás la cambian.
 */
export function pasoDeHistorial({
  enDireccion,
  abierto,
  encima,
}: {
  enDireccion: string | null;
  abierto: string | null;
  encima: boolean;
}): PasoDeHistorial {
  if (enDireccion === abierto) return "nada";
  if (abierto !== null) return enDireccion === null ? "agregar" : "cambiar";
  // Volver y no quitar: si no, quedarían dos entradas iguales y «Atrás» parecería no hacer nada.
  return encima ? "volver" : "quitar";
}

/** Lo que se usa de `window`. */
export interface VentanaConHistorial {
  location: Pick<Location, "pathname" | "search">;
  history: Pick<History, "state" | "length" | "scrollRestoration" | "pushState" | "replaceState" | "back">;
  addEventListener: (tipo: "popstate", fn: () => void) => void;
  removeEventListener: (tipo: "popstate", fn: () => void) => void;
}

export interface EnlaceDeAviso {
  /** El aviso abierto, o `null` al cerrarlo. */
  poner: (id: string | null) => void;
  soltar: () => void;
}

/** Mantiene juntos el aviso abierto y la dirección. `alIr`: «Atrás» o «Adelante» llevaron a otro aviso, o a ninguno. */
export function crearEnlaceDeAviso(ventana: VentanaConHistorial, alIr: (id: string | null) => void): EnlaceDeAviso {
  const { history: historial, location: direccion } = ventana;
  let abierto = idDeEnlace(direccion.search);
  /** Se pidió volver y el navegador todavía no llega: hasta entonces la dirección es la de antes. */
  let volviendo = false;

  const poner = (id: string | null) => {
    abierto = id;
    if (volviendo) return;
    const encima = abiertoDesdeElMapa(historial.state) && historial.length > 1;
    switch (pasoDeHistorial({ enDireccion: idDeEnlace(direccion.search), abierto, encima })) {
      case "agregar":
        // Al volver a esta entrada el navegador no mueve la página: «Ver en el mapa» acaba de subirla.
        historial.scrollRestoration = "manual";
        historial.pushState({ [ENCIMA]: true }, "", rutaDeAviso(id!));
        historial.scrollRestoration = "auto";
        break;
      case "cambiar":
        historial.replaceState(encima ? { [ENCIMA]: true } : null, "", rutaDeAviso(id!));
        break;
      case "volver":
        volviendo = true;
        historial.back();
        break;
      case "quitar":
        historial.replaceState(null, "", RUTA);
        break;
      case "nada":
    }
  };

  const alMoverse = () => {
    const pedido = volviendo;
    volviendo = false;
    if (direccion.pathname !== RUTA) return;
    // Después de este aviso el navegador mira si debe mover la página; desde ahí, como siempre, para las demás pantallas.
    setTimeout(() => void (historial.scrollRestoration = "auto"), 0);
    // Se abrió otro mientras se volvía: ese es el que vale.
    if (pedido) poner(abierto);
    else alIr(idDeEnlace(direccion.search));
  };

  ventana.addEventListener("popstate", alMoverse);
  return { poner, soltar: () => ventana.removeEventListener("popstate", alMoverse) };
}
