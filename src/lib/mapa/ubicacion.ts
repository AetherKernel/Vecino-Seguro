import { RADIOS_GRUPO } from "./marcas";

/**
 * «Tu ubicación» es un anillo con cuatro marcas: rodea al grupo donde está la persona sin tapar su número, y su
 * forma no se confunde con un aviso de sismo, que también es azul. El punto del centro lo dibuja cada mapa debajo
 * de los avisos.
 */

/** Por fuera del grupo más grande. */
export const RADIO_ANILLO = RADIOS_GRUPO[2] + 4;
const MARCA = 5;
/** Lado del dibujo completo, en px. */
export const LADO_ANILLO = 2 * (RADIO_ANILLO + MARCA + 2);

export function svgDeUbicacion(): string {
  const c = LADO_ANILLO / 2;
  const desde = c - RADIO_ANILLO - MARCA;
  const hasta = c + RADIO_ANILLO;
  const trazos = `<circle cx="${c}" cy="${c}" r="${RADIO_ANILLO}"/><path d="M${c} ${desde}v${MARCA}M${c} ${hasta}v${MARCA}M${desde} ${c}h${MARCA}M${hasta} ${c}h${MARCA}"/>`;
  // Debajo, un halo del color del fondo para que se vea sobre cualquier calle.
  return `<svg viewBox="0 0 ${LADO_ANILLO} ${LADO_ANILLO}" width="${LADO_ANILLO}" height="${LADO_ANILLO}" fill="none" stroke-linecap="round" aria-hidden="true"><g stroke="var(--color-fondo)" stroke-width="6">${trazos}</g><g stroke="var(--color-info)" stroke-width="3">${trazos}</g></svg>`;
}
