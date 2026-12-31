/**
 * Guarda por un momento una lectura igual para todos (ADR-155). Quienes llegan a la vez comparten una sola consulta, y
 * nunca hay dos en curso: quien necesita una posterior a un cambio espera a que termine la actual y comparte la siguiente.
 */
export function crearMemoriaCorta<T>(leer: () => Promise<T>, duraMs: number, ahora: () => number) {
  let guardada: { valor: T; vence: number } | null = null;
  let enVuelo: Promise<T> | null = null;
  /** Algo cambio despues de empezar `enVuelo`: sirve a quien ya la esperaba y a nadie mas. */
  let anticuada = false;
  let siguiente: Promise<T> | null = null;

  const consultar = (): Promise<T> => {
    const vence = ahora() + duraMs;
    anticuada = false;
    siguiente = null;
    enVuelo = leer()
      .then((valor) => {
        if (!anticuada) guardada = { valor, vence };
        return valor;
      })
      .finally(() => {
        enVuelo = null;
      });
    return enVuelo;
  };

  /**
   * Al terminar una lectura, otro que pregunta puede empezar la siguiente antes que quienes la esperaban. Esa ya les
   * sirve: empezo despues de sus cambios.
   */
  const compartirSiguiente = (): Promise<T> => enVuelo ?? consultar();

  return {
    leer: (): Promise<T> => {
      if (guardada && guardada.vence > ahora()) return Promise.resolve(guardada.valor);
      if (!enVuelo) return consultar();
      if (!anticuada) return enVuelo;
      return (siguiente ??= enVuelo.then(compartirSiguiente, compartirSiguiente));
    },
    /** Algo cambio: lo guardado y lo que venga en camino ya no valen. */
    olvidar: (): void => {
      guardada = null;
      anticuada = enVuelo !== null;
    },
  };
}
