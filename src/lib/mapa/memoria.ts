import type { Coordenada, IdCategoria } from "@/lib/tipos";
import type { Encuadre } from "./encuadre";
import type { IdRango } from "./filtros";
import type { OrdenLista, Referencia } from "./orden";

/**
 * Lo que la persona estaba haciendo en el Mapa, para encontrarlo igual al volver de otra pantalla (ADR-145).
 * Vive solo en memoria mientras la app está abierta: qué zona mira alguien no se guarda en el teléfono ni se
 * envía, y al recargar se olvida.
 */
export interface MemoriaMapa {
  filtro: IdCategoria | null;
  rango: IdRango;
  lista: "avisos" | "sismos";
  orden: OrdenLista;
  /** Desde dónde se ordena «cerca»; `null` si no hay ubicación ni distrito. */
  referencia: Referencia | null;
  /** El último encuadre que dejó la persona; `null` si nunca movió el mapa. */
  vista: Encuadre | null;
  /** El distrito que había en Inicio la última vez: solo vuelve a mandar si cambia. */
  distrito: string | null;
  /** Cuántas filas se veían de cada lista, tras «Ver más»: sin ellas no se puede volver al mismo sitio. */
  filas: { avisos: number; sismos: number };
  /** Cuánto se había bajado en la página (teléfono) y en el panel de la lista (escritorio). */
  desplazamiento: { pagina: number; panel: number };
}

export const MAPA_NUEVO: MemoriaMapa = {
  filtro: null,
  rango: "todo",
  lista: "avisos",
  orden: "cerca",
  referencia: null,
  vista: null,
  distrito: null,
  filas: { avisos: 0, sismos: 0 },
  desplazamiento: { pagina: 0, panel: 0 },
};

let memoria: MemoriaMapa | null = null;

export const leerMemoriaMapa = (): MemoriaMapa | null => memoria;

export function guardarMemoriaMapa(cambios: Partial<MemoriaMapa>): void {
  memoria = { ...(memoria ?? MAPA_NUEVO), ...cambios };
}

/** Cuánto se acerca el mapa a un distrito. */
export const ZOOM_DISTRITO = 13;

/**
 * Con qué abre el Mapa. Con el enlace de un aviso (también tras publicar) empieza de cero: un filtro o un
 * encuadre viejo podrían esconderlo. El distrito de Inicio manda la primera vez y cuando cambia; si no, todo
 * sigue como se dejó.
 */
export function comoAbreElMapa(
  previo: MemoriaMapa | null,
  {
    conEnlace,
    distrito,
    centroDistrito,
    yo,
    familiar = null,
  }: {
    conEnlace: boolean;
    distrito: string | null;
    centroDistrito: Coordenada | null;
    /** La ubicación, si ya se conocía al entrar. Si llega después, la lista no se reordena sola. */
    yo: Referencia | null;
    /** Dónde está el familiar pedido desde el Círculo: manda sobre lo demás, y la página empieza arriba. */
    familiar?: Encuadre | null;
  },
): MemoriaMapa {
  if (familiar) {
    const abre = comoAbreElMapa(previo, { conEnlace, distrito, centroDistrito, yo });
    return { ...abre, vista: familiar, desplazamiento: MAPA_NUEVO.desplazamiento };
  }
  if (conEnlace) return { ...MAPA_NUEVO, orden: "recientes", distrito };
  const antes = previo ?? MAPA_NUEVO;
  // La ubicación se pone al día al volver; un distrito elegido se queda.
  const base =
    antes.referencia?.de === "distrito" ? antes : { ...antes, referencia: yo ?? antes.referencia };
  if (!distrito || !centroDistrito || (previo && previo.distrito === distrito)) return { ...base, distrito };
  return {
    ...base,
    distrito,
    vista: { centro: centroDistrito, zoom: ZOOM_DISTRITO },
    orden: "cerca",
    referencia: { de: "distrito", nombre: distrito },
    desplazamiento: MAPA_NUEVO.desplazamiento,
  };
}
