import { puntoVigente } from "./circulo-compartir";
import type { Coordenada } from "./tipos";

/**
 * Hasta cuándo vale un punto ya leído para decir dónde está la persona. Más estricto que para el Círculo:
 * un aviso queda fijo en el mapa, y en 3 minutos a pie ya se está a la vuelta de la esquina.
 */
export const PUNTO_RECIENTE_MS = 3 * 60_000;

export const esReciente = (leidoEn: number | null, ahora: number): boolean =>
  leidoEn !== null && ahora - leidoEn <= PUNTO_RECIENTE_MS;

interface UbicacionCompartida {
  coordenada: Coordenada | null;
  actualizadoEn: number | null;
  sinLecturaDesde: number | null;
}

/** El punto que ya tiene la app, solo si todavía dice dónde está el teléfono. */
export const puntoReciente = (u: UbicacionCompartida, ahora: number): Coordenada | null =>
  puntoVigente(u, ahora) && esReciente(u.actualizadoEn, ahora) ? u.coordenada : null;

/**
 * El punto con el que se confirma un aviso ajeno. Si el que hay es viejo se lee otro, porque el GPS
 * también calla cuando la persona está quieta. `sin_lectura` si no se pudo. Sin ningún punto previo nadie
 * dio el permiso: devuelve `null` y el registro ya dice que hace falta.
 */
export async function puntoParaConfirmar(
  u: UbicacionCompartida,
  ahora: number,
  leer: () => Promise<Coordenada>,
): Promise<Coordenada | null | "sin_lectura"> {
  if (u.coordenada === null) return null;
  const punto = puntoReciente(u, ahora);
  if (punto) return punto;
  try {
    return await leer();
  } catch {
    return "sin_lectura";
  }
}

/** Una lectura suelta del GPS, con plazo. */
export function leerPuntoAhora(): Promise<Coordenada> {
  return new Promise((listo, fallo) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => listo({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      fallo,
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 15_000 },
    );
  });
}

export const NO_SABEMOS_DONDE_ESTAS =
  "No pudimos saber dónde estás ahora, así que no se confirmó. Revisa que la ubicación del teléfono esté encendida y vuelve a tocar «Yo también lo vi».";
