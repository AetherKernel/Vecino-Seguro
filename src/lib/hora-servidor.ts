import { PREFIJO_API } from "./api/contrato";

/**
 * La hora del servidor (ADR-173). El plazo del Círculo se mide con ella en los dos teléfonos. Sale de la cabecera
 * `Date` de cada respuesta; entre respuestas avanza con un reloj que no cambia si la persona mueve la hora.
 *
 * `null` es «no se sabe»: todavía no respondió el servidor, o el teléfono durmió o le cambiaron la hora desde la
 * última respuesta. Quien pregunta decide qué hacer, y ante la duda no se muestra ninguna ubicación.
 */

/** Cuánto pueden separarse los dos relojes del teléfono entre respuestas sin dudar de la cuenta. */
const DESFASE_TOLERADO_MS = 2_000;

/** `Date` viene en segundos enteros: la hora exacta está en algún punto de ese segundo. */
const UN_SEGUNDO_MS = 1_000;

interface Relojes {
  /** El del teléfono, que la persona puede cambiar. */
  local: () => number;
  /** El que solo avanza. En algunos teléfonos se detiene mientras duermen. */
  corrido: () => number;
}

/** Cómo estaban los relojes al salir un pedido. */
export interface Salida {
  corrido: number;
  desfase: number;
}

export function crearRelojDelServidor({ local, corrido }: Relojes) {
  /** Entre qué valores está «hora del servidor menos reloj que solo avanza», y cuánto se separaban los otros dos. */
  let cuenta: { min: number; max: number; desfase: number } | null = null;
  let veces = 0;
  const oyentes = new Set<() => void>();

  const desfase = () => local() - corrido();
  const sigueIgual = (antes: number) => Math.abs(desfase() - antes) <= DESFASE_TOLERADO_MS;
  /** En milisegundos enteros, como la pide el servidor: `performance.now()` trae decimales. */
  const estimada = () => (cuenta === null ? null : Math.round(corrido() + (cuenta.min + cuenta.max) / 2));
  const ahora = () => (cuenta !== null && sigueIgual(cuenta.desfase) ? estimada() : null);

  return {
    ahora,
    /** La última cuenta, aunque haya dudas. Solo para ordenar lo que pasó; nunca para decir si un plazo vale. */
    aproximada: estimada,
    alSalir: (): Salida => ({ corrido: corrido(), desfase: desfase() }),
    /** Anota la cabecera `Date` de una respuesta. */
    anotar(fecha: string | null, salida: Salida): void {
      const servidor = fecha === null ? NaN : Date.parse(fecha);
      // Si el teléfono durmió con el pedido en camino, la respuesta pudo esperar mucho antes de leerse.
      if (!Number.isFinite(servidor) || !sigueIgual(salida.desfase)) return;
      let min = servidor - corrido();
      let max = servidor + UN_SEGUNDO_MS - salida.corrido;
      // Cada respuesta acota un poco más la cuenta; si no encaja con lo anterior, manda la nueva.
      const encaja =
        ahora() !== null && cuenta !== null && Math.max(min, cuenta.min) <= Math.min(max, cuenta.max);
      if (encaja && cuenta) {
        min = Math.max(min, cuenta.min);
        max = Math.min(max, cuenta.max);
      }
      cuenta = { min, max, desfase: desfase() };
      if (encaja) return;
      veces += 1;
      for (const avisar of [...oyentes]) avisar();
    },
    /** Avisa cada vez que se empieza a saber la hora o que se corrige: hay que volver a mirar los plazos. */
    alSaberla(avisar: () => void): () => void {
      oyentes.add(avisar);
      return () => void oyentes.delete(avisar);
    },
    vecesSabida: () => veces,
  };
}

export const relojDelServidor = crearRelojDelServidor({
  local: () => Date.now(),
  corrido: () => performance.now(),
});

/** La hora del servidor en epoch ms, siempre un entero, o null si no se sabe. */
export const horaDelServidor = (): number | null => relojDelServidor.ahora();

/** Sin esto, un pedido colgado dejaría a medias el latido y el reintento del corte. */
const ESPERA_MAXIMA_MS = 10_000;

/** Los navegadores sin `AbortSignal.timeout` (iOS 15) siguen como antes, sin límite. */
export const conLimite = (): AbortSignal | undefined =>
  typeof AbortSignal.timeout === "function" ? AbortSignal.timeout(ESPERA_MAXIMA_MS) : undefined;

/** `fetch` que además anota la hora de la respuesta. Nunca de una copia guardada: su hora sería vieja. */
export async function pedirConHora(ruta: string, opciones: RequestInit = {}): Promise<Response> {
  const salida = relojDelServidor.alSalir();
  const respuesta = await fetch(ruta, { ...opciones, cache: "no-store" });
  relojDelServidor.anotar(respuesta.headers?.get("date") ?? null, salida);
  return respuesta;
}

let enCamino: Promise<number | null> | null = null;

/** La hora del servidor; si no se sabe, la pregunta. null si tampoco así: no hay conexión. */
export function pedirHora(): Promise<number | null> {
  const sabida = horaDelServidor();
  if (sabida !== null) return Promise.resolve(sabida);
  // Sin backend detrás de /api responde Next con un 404, y también trae la hora.
  enCamino ??= pedirConHora(`${PREFIJO_API}/salud`, { signal: conLimite() })
    .then(horaDelServidor, () => null)
    .finally(() => {
      enCamino = null;
    });
  return enCamino;
}
