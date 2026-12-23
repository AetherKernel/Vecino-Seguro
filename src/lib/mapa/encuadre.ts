import type { Coordenada } from "@/lib/tipos";

/** Centro por defecto: Lima. */
export const CENTRO_LIMA: Coordenada = { lat: -12.05, lng: -77.03 };

function mediana(valores: number[]): number {
  const orden = [...valores].sort((a, b) => a - b);
  const medio = Math.floor(orden.length / 2);
  return orden.length % 2 === 1
    ? (orden[medio] as number)
    : ((orden[medio - 1] as number) + (orden[medio] as number)) / 2;
}

/**
 * Dónde mira el mapa antes de que la persona lo mueva. Depende solo de lo que se sabe, no de
 * en qué orden llegaron los datos: la ubicación de la persona si se conoce; si no, la mediana
 * de los avisos de la red (no el primero, que cambiaba según el orden de carga) y, sin nada,
 * Lima.
 */
export function centroInicial(
  usuario: Coordenada | null,
  avisos: readonly { coordenada: Coordenada }[],
): Coordenada {
  if (usuario) return usuario;
  if (avisos.length === 0) return CENTRO_LIMA;
  return {
    lat: mediana(avisos.map((a) => a.coordenada.lat)),
    lng: mediana(avisos.map((a) => a.coordenada.lng)),
  };
}
