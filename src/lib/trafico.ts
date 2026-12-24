import { distanciaMetros } from "./geo";
import { coordenadaDeDistrito, referenciaMasCercana } from "./zonas";
import type { Coordenada } from "./tipos";

/**
 * Boton "Ver el trafico" (ADR-113): abre Google Maps con la capa de transito.
 *
 * Privacidad: la app no consulta ningun servicio de trafico. Al tocar el boton se abre una
 * pagina de Google y lo unico que viaja en el enlace es el CENTRO DEL DISTRITO de
 * referencia (ADR-015), nunca la coordenada exacta de la persona. Sin ubicacion, el centro
 * de Lima.
 */
export const CENTRO_DE_LIMA: Coordenada = { lat: -12.0464, lng: -77.0428 };

const ZOOM_TRAFICO = 13;

export function centroParaTrafico(
  desde: Coordenada | null,
  distritoElegido: string | null = null,
): Coordenada {
  // El distrito que el vecino eligió en Inicio manda sobre el GPS (V1-003).
  const elegido = distritoElegido ? coordenadaDeDistrito(distritoElegido) : null;
  if (elegido) return elegido;
  if (!desde) return CENTRO_DE_LIMA;
  const referencia = referenciaMasCercana(desde);
  return referencia && distanciaMetros(desde, referencia.coordenada) <= 8_000
    ? referencia.coordenada
    : CENTRO_DE_LIMA;
}

/** `!5m1!1e1` es el parametro de Google Maps que enciende la capa de trafico. */
export function urlTrafico(centro: Coordenada): string {
  return `https://www.google.com/maps/@${centro.lat},${centro.lng},${ZOOM_TRAFICO}z/data=!5m1!1e1`;
}
