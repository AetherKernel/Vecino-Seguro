/**
 * Duraciones, curvas y resortes de toda la app (ADR-143). Motion los lee de aquí y el CSS usa los
 * mismos valores como tokens en `globals.css`; `movimiento.test.ts` compara los dos.
 */

/** En segundos, como los pide Motion. Son `--dur-rapida`, `--dur-media` y `--dur-hoja`. */
export const DURACION = {
  /** Botones, chips y lo que se va. */
  rapida: 0.14,
  /** El cambio de una lista: filtrar, pasar a la otra o ver más. Todas las filas a la vez. */
  lista: 0.18,
  /** Lo que aparece dentro de una pantalla, y el cambio de pantalla. */
  media: 0.24,
  /** La hoja y el panel de detalle. */
  hoja: 0.34,
} as const;

/** Son `--curva` (dentro de una pantalla), `--curva-hoja` (lo que cruza la pantalla) y `--curva-salida`. */
export const CURVA = {
  app: [0.2, 0, 0, 1],
  hoja: [0.32, 0.72, 0, 1],
  /** La hoja y el panel al irse: arranca a la velocidad que traía el dedo, sin salir disparada. */
  salida: [0.4, 0.4, 0.7, 1],
} as const;

type Curva = [number, number, number, number];

/** Lo que usa Motion si un componente no pide otra cosa. */
export const TRANSICION = { duration: DURACION.media, ease: [...CURVA.app] as Curva };

/** Las listas del Mapa (ADR-167). */
export const TRANSICION_LISTA = { duration: DURACION.lista, ease: [...CURVA.app] as Curva };

/** Lo que se va: más corto que lo que llega, para que nada estorbe. */
export const TRANSICION_SALIDA = { duration: DURACION.rapida, ease: [...CURVA.app] as Curva };

/** Lo que cambia de sitio porque se tocó: la selección de los filtros, la pestaña, una fila que se corre. */
export const RESORTE = { type: "spring", visualDuration: 0.28, bounce: 0.18 } as const;

/** La hoja de detalle del teléfono, al subir y al soltarla a medias. La mueve el CSS, porque el arrastre es de
    Base UI: esta misma curva está en `--resorte-hoja`, escrita con `linear()`. */
export const RESORTE_HOJA = { visualDuration: DURACION.hoja, bounce: 0.18 } as const;

/** El visto de «hecho»: se pasa un poco de su tamaño y vuelve. */
export const RESORTE_VISTO = { type: "spring", visualDuration: 0.3, bounce: 0.45 } as const;

/** Entre un elemento y el siguiente cuando entran varios. */
export const PASO_ESCALONADO = 0.035;
/** Con más elementos, los últimos entran junto con este: una lista larga no se hace esperar. */
export const TOPE_ESCALONADO = 6;

/** Cuánto espera el elemento `indice` para entrar, en segundos. */
export const retrasoEscalonado = (indice: number): number =>
  Math.min(Math.max(indice, 0), TOPE_ESCALONADO) * PASO_ESCALONADO;
