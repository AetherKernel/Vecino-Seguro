/**
 * Guarda por un momento una lectura igual para todos (ADR-155). Quienes llegan a la vez comparten una sola consulta.
 */
export function crearMemoriaCorta<T>(leer: () => Promise<T>, duraMs: number, ahora: () => number) {
  let guardada: { valor: T; vence: number } | null = null;
  let enVuelo: Promise<T> | null = null;

  const consultar = (): Promise<T> => {
    const vence = ahora() + duraMs;
    const consulta: Promise<T> = leer()
      .then((valor) => {
        // Si mientras tanto se olvido, esta lectura puede ser de antes del cambio: no se guarda.
        if (enVuelo === consulta) guardada = { valor, vence };
        return valor;
      })
      .finally(() => {
        if (enVuelo === consulta) enVuelo = null;
      });
    enVuelo = consulta;
    return consulta;
  };

  return {
    leer: (): Promise<T> =>
      guardada && guardada.vence > ahora() ? Promise.resolve(guardada.valor) : (enVuelo ?? consultar()),
    /** Algo cambio: lo guardado y lo que venga en camino ya no valen. */
    olvidar: (): void => {
      guardada = null;
      enVuelo = null;
    },
  };
}
