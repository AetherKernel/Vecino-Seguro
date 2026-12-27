/** Las pestañas, en el orden en que van en la barra. La barra las dibuja y el cambio de pantalla sigue este orden. */
export const RUTAS_PESTANAS = ["/", "/mapa", "/reportar", "/circulo", "/cuenta"] as const;

export type RutaPestana = (typeof RUTAS_PESTANAS)[number];

const alRepetir = new Map<RutaPestana, Set<() => void>>();

/** Escucha cuando se toca la pestaña en la que ya se está. Devuelve cómo dejar de escuchar. */
export function alRepetirPestana(ruta: RutaPestana, fn: () => void): () => void {
  const oyentes = alRepetir.get(ruta) ?? new Set();
  alRepetir.set(ruta, oyentes.add(fn));
  return () => void oyentes.delete(fn);
}

/** La barra avisa: esa pantalla vuelve a como se abrió. Devuelve si alguien escuchaba. */
export function repetirPestana(ruta: RutaPestana): boolean {
  const oyentes = alRepetir.get(ruta);
  oyentes?.forEach((fn) => fn());
  return oyentes !== undefined && oyentes.size > 0;
}

/** Por dónde entra la pantalla nueva: 1, desde la derecha; -1, desde la izquierda; 0, sin moverse de lado. */
export type Lado = -1 | 0 | 1;

/** Lo que no es pestaña (Acerca de, los textos legales) va después de la última: se llega a ello avanzando. */
function lugar(ruta: string): number {
  const i = (RUTAS_PESTANAS as readonly string[]).indexOf(ruta);
  return i < 0 ? RUTAS_PESTANAS.length : i;
}

/** El lado depende de dónde está cada pantalla y no de cómo se llegó: con el botón atrás sale al revés. */
export function ladoDeEntrada(desde: string, hasta: string): Lado {
  return Math.sign(lugar(hasta) - lugar(desde)) as Lado;
}
