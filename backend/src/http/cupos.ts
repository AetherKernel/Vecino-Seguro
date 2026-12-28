/**
 * Cupos de lectura en la memoria de esta instancia (ADR-155).
 *
 * Contar una lectura en la base costaba mas que la lectura. Aqui no se guarda nada: ni la IP sale del proceso ni
 * sobrevive a la ventana. Cada instancia cuenta lo suyo, asi que el tope real es este por el numero de instancias:
 * sirve para frenar un abuso, no para una cuenta exacta. Lo que escribe se sigue contando en la base.
 */
export function crearCuposEnMemoria(ventanaMs: number) {
  let vence = Number.NEGATIVE_INFINITY;
  const usados = new Map<string, number>();

  /** Gasta uno. Devuelve null si cabia, o la hora en que se puede reintentar. */
  return (clave: string, maximo: number, ahora: number): number | null => {
    // Una sola ventana para todos: al vencer se vacia entera y la memoria no crece.
    if (ahora >= vence) {
      usados.clear();
      vence = ahora + ventanaMs;
    }
    const uso = (usados.get(clave) ?? 0) + 1;
    if (uso > maximo) return vence;
    usados.set(clave, uso);
    return null;
  };
}
