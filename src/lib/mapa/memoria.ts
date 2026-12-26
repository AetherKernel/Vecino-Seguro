import type { Coordenada, IdCategoria } from "@/lib/tipos";
import type { Encuadre } from "./encuadre";
import type { IdRango } from "./filtros";

/**
 * Lo que la persona estaba haciendo en el Mapa, para encontrarlo igual al volver de otra pantalla (ADR-145).
 * Vive solo en memoria mientras la app está abierta: qué zona mira alguien no se guarda en el teléfono ni se
 * envía, y al recargar se olvida.
 */
export interface MemoriaMapa {
  filtro: IdCategoria | null;
  rango: IdRango;
  lista: "avisos" | "sismos";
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
 * Con qué abre el Mapa. Tras publicar («Ver en el mapa») empieza de cero: un filtro o un encuadre viejo
 * podrían esconder el aviso nuevo. El distrito de Inicio manda la primera vez y cuando cambia; si no, todo
 * sigue como se dejó.
 */
export function comoAbreElMapa(
  previo: MemoriaMapa | null,
  {
    verLaRed,
    distrito,
    centroDistrito,
  }: { verLaRed: boolean; distrito: string | null; centroDistrito: Coordenada | null },
): MemoriaMapa {
  if (verLaRed) return { ...MAPA_NUEVO, distrito };
  const base = previo ?? MAPA_NUEVO;
  if (!centroDistrito || (previo && previo.distrito === distrito)) return { ...base, distrito };
  return {
    ...base,
    distrito,
    vista: { centro: centroDistrito, zoom: ZOOM_DISTRITO },
    desplazamiento: MAPA_NUEVO.desplazamiento,
  };
}
