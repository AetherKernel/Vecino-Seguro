/**
 * Descarga de una parte de la app al usarse. `React.lazy` (y `next/dynamic`) recuerda un fallo
 * hasta recargar la página y tumba la pantalla entera; aquí un fallo se olvida y el siguiente
 * intento vuelve a pedirla.
 */
export interface Cargador<T> {
  /** Lo ya descargado, o `null`. */
  actual(): T | null;
  cargar(): Promise<T>;
}

export function crearCargador<T>(importar: () => Promise<T>): Cargador<T> {
  let valor: T | null = null;
  let enCurso: Promise<T> | null = null;
  return {
    actual: () => valor,
    cargar() {
      enCurso ??= importar().then(
        (v) => {
          valor = v;
          return v;
        },
        (error: unknown) => {
          enCurso = null;
          throw error;
        },
      );
      return enCurso;
    },
  };
}
