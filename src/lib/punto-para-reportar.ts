import { LIMITES_ANTISYBIL } from "./antisybil";
import { pasosParaActivarUbicacion, puntoVigente } from "./circulo-compartir";
import { distanciaMetros } from "./geo";
import type { Coordenada } from "./tipos";

/**
 * Hasta cuándo vale un punto ya leído para decir dónde está la persona. Más estricto que para el Círculo:
 * un aviso queda fijo en el mapa, y en 3 minutos a pie ya se está a la vuelta de la esquina.
 */
export const PUNTO_RECIENTE_MS = 3 * 60_000;

/** Margen con el que se puede confirmar: la mitad de los 300 m de la regla. Con más, «estuve ahí» no se sabe. */
export const MARGEN_PARA_CONFIRMAR_M = LIMITES_ANTISYBIL.radioCorroboracionM / 2;

/** Con más margen que esto el punto del mapa puede estar en otra parte del barrio: hay que decirlo. */
export const MARGEN_GRANDE_M = 200;
/** Un aviso se redondea a unos 100 m: entre márgenes así de chicos da igual cuál sea menor. */
const MARGEN_BUENO_M = 50;

export const esReciente = (leidoEn: number | null, ahora: number): boolean =>
  leidoEn !== null && ahora - leidoEn <= PUNTO_RECIENTE_MS;

interface UbicacionCompartida {
  coordenada: Coordenada | null;
  precisionM: number | null;
  actualizadoEn: number | null;
  sinLecturaDesde: number | null;
}

/** El punto que ya tiene la app, solo si todavía dice dónde está el teléfono. */
export const puntoReciente = (
  u: Omit<UbicacionCompartida, "precisionM">,
  ahora: number,
): Coordenada | null =>
  puntoVigente(u, ahora) && esReciente(u.actualizadoEn, ahora) ? u.coordenada : null;

export interface LecturaDePunto {
  coordenada: Coordenada;
  /** Radio de incertidumbre que reporta el navegador, en metros. */
  precisionM: number | null;
  leidoEn: number;
}

export type FalloDePunto = "sin_permiso" | "sin_lectura";

/**
 * Dos intentos: el GPS preciso y, si no hay señal o tarda (bajo techo es lo normal), la ubicación por wifi
 * o antenas, que llega con más margen. Sin permiso no se insiste.
 */
const INTENTOS: readonly PositionOptions[] = [
  // maximumAge: 0 evita que el navegador reutilice una posicion vieja y ya invalida.
  { enableHighAccuracy: true, timeout: 10_000, maximumAge: 0 },
  { enableHighAccuracy: false, timeout: 10_000, maximumAge: 60_000 },
];
const SIN_PERMISO = 1;

/** Una lectura suelta del GPS. Si no se puede, falla con un `FalloDePunto`. */
export async function leerPunto(): Promise<LecturaDePunto> {
  if (!("geolocation" in navigator)) throw "sin_lectura" satisfies FalloDePunto;
  for (const opciones of INTENTOS) {
    try {
      const pos = await new Promise<GeolocationPosition>((listo, fallo) =>
        navigator.geolocation.getCurrentPosition(listo, fallo, opciones),
      );
      const ahora = Date.now();
      return {
        coordenada: { lat: pos.coords.latitude, lng: pos.coords.longitude },
        // La precision la reporta el navegador. En un telefono con GPS son metros;
        // en una laptop, que se ubica por wifi o IP, pueden ser kilometros — y ahi el
        // distrito detectado no va a ser el correcto por mas fina que sea nuestra lista.
        // Mostrarla es lo que permite al vecino saber si puede confiar en el resultado.
        precisionM: Number.isFinite(pos.coords.accuracy) ? pos.coords.accuracy : null,
        // La hora de la lectura y no la de la respuesta. Acotada, porque algún navegador da otra época.
        leidoEn: Math.max(ahora - (opciones.maximumAge ?? 0), Math.min(ahora, pos.timestamp || ahora)),
      };
    } catch (error) {
      if ((error as { code?: unknown } | null)?.code === SIN_PERMISO) {
        throw "sin_permiso" satisfies FalloDePunto;
      }
    }
  }
  throw "sin_lectura" satisfies FalloDePunto;
}

type PuntoLeido = Pick<LecturaDePunto, "precisionM" | "leidoEn">;

/**
 * La ubicación por wifi puede llegar mucho peor que el punto que ya estaba en pantalla. Mientras ese valga,
 * no se cambia por uno de margen grande.
 */
export const esMejorElQueHay = (
  actual: PuntoLeido | null,
  nueva: PuntoLeido,
  ahora: number,
): boolean =>
  actual !== null &&
  esReciente(actual.leidoEn, ahora) &&
  (nueva.precisionM ?? 0) > MARGEN_GRANDE_M &&
  (actual.precisionM ?? Infinity) < (nueva.precisionM ?? 0);

/**
 * Con el punto en pantalla vencido: el que la app sigue leyendo sirve igual si su margen no es peor y si la persona
 * sigue cerca. Si se alejó, el aviso saldría en un lugar que no vio: tiene que verlo antes (ADR-178).
 */
export function relevoAlDia(
  u: UbicacionCompartida,
  actual: { coordenada: Coordenada; precisionM: number | null },
  ahora: number,
): LecturaDePunto | null {
  const coordenada = puntoReciente(u, ahora);
  if (!coordenada || u.actualizadoEn === null) return null;
  if (distanciaMetros(actual.coordenada, coordenada) > LIMITES_ANTISYBIL.radioCorroboracionM) return null;
  return (u.precisionM ?? Infinity) <= Math.max(actual.precisionM ?? Infinity, MARGEN_BUENO_M)
    ? { coordenada, precisionM: u.precisionM, leidoEn: u.actualizadoEn }
    : null;
}

const margenSirve = (precisionM: number | null) =>
  precisionM === null || precisionM <= MARGEN_PARA_CONFIRMAR_M;

/** Con otra lectura en camino, un punto de margen grande no se publica solo: se espera, o la persona lo acepta. */
export const esperaMejorPunto = (buscando: boolean, precisionM: number | null): boolean =>
  buscando && !margenSirve(precisionM);

/**
 * El punto con el que se confirma un aviso ajeno, o por qué no se puede. Si el que hay es viejo o impreciso
 * se lee otro, porque el GPS también calla cuando la persona está quieta. Sin ningún punto previo nadie
 * dio el permiso: el punto es `null` y el registro ya dice que hace falta.
 */
export async function puntoParaConfirmar(
  u: UbicacionCompartida,
  ahora: number,
  leer: () => Promise<LecturaDePunto>,
  /** Los pasos para permitir la ubicación en este aparato. */
  pasos?: string,
): Promise<{ punto: Coordenada | null } | { motivo: string }> {
  if (u.coordenada === null) return { punto: null };
  const punto = puntoReciente(u, ahora);
  if (punto && margenSirve(u.precisionM)) return { punto };
  try {
    const lectura = await leer();
    return margenSirve(lectura.precisionM)
      ? { punto: lectura.coordenada }
      : { motivo: textoMargenGrande(lectura.precisionM ?? 0) };
  } catch (fallo) {
    if (fallo === "sin_permiso") return { motivo: confirmarSinPermiso(pasos) };
    // Con un punto de hace poco la ubicación está encendida: lo que falla es el margen.
    return { motivo: punto ? textoMargenGrande(u.precisionM ?? 0) : CONFIRMAR_SIN_LECTURA };
  }
}

export const CONFIRMAR_SIN_LECTURA =
  "No pudimos saber dónde estás ahora, así que no se confirmó. Revisa que la ubicación del teléfono esté encendida y vuelve a tocar «Yo también lo vi».";

export const confirmarSinPermiso = (pasos: string = pasosParaActivarUbicacion("escritorio")): string =>
  `No se confirmó porque este sitio no tiene permiso para ver tu ubicación. ${pasos} Luego vuelve y toca «Yo también lo vi».`;

/** No aconseja salir a buscar señal: lo que se confirma puede ser un robo en curso. */
export const textoMargenGrande = (precisionM: number): string =>
  `No se confirmó: tu teléfono no sabe bien dónde estás (margen de ±${Math.ceil(precisionM)} m; hace falta ${MARGEN_PARA_CONFIRMAR_M} m o menos). Prende el wifi, revisa que la ubicación exacta esté permitida y vuelve a tocar «Yo también lo vi». No salgas si no es seguro.`;
