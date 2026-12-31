import { listaDistritos } from "./zonas";

/**
 * Distrito que el vecino eligió a mano para ver los avisos de su zona. Se guarda solo en
 * el teléfono (ADR-015): no viaja a ningún servidor.
 */
export const CLAVE_ZONA_ELEGIDA = "vecino-seguro:zona-elegida:v1";

type Almacen = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function almacenDelNavegador(): Almacen | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

/** Solo acepta un distrito de la lista: un valor viejo o manipulado se ignora. */
export function leerZonaElegida(almacen: Almacen | null = almacenDelNavegador()): string | null {
  if (!almacen) return null;
  try {
    const valor = almacen.getItem(CLAVE_ZONA_ELEGIDA);
    return valor && listaDistritos().includes(valor) ? valor : null;
  } catch {
    return null;
  }
}

const CAMBIO = "vecino-seguro:zona-elegida";

/** Inicio puede mostrar el distrito en dos tarjetas: cuando una lo cambia, la otra se entera. */
export function alCambiarZonaElegida(avisar: (distrito: string | null) => void): () => void {
  const oir = (e: Event) => avisar((e as CustomEvent<string | null>).detail);
  window.addEventListener(CAMBIO, oir);
  return () => window.removeEventListener(CAMBIO, oir);
}

export function guardarZonaElegida(
  distrito: string | null,
  almacen: Almacen | null = almacenDelNavegador(),
): void {
  const valido = distrito && listaDistritos().includes(distrito) ? distrito : null;
  try {
    if (valido) almacen?.setItem(CLAVE_ZONA_ELEGIDA, valido);
    else almacen?.removeItem(CLAVE_ZONA_ELEGIDA);
  } catch {
    // Sin almacenamiento la elección dura hasta cerrar la pestaña: molesto, no roto.
  }
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent(CAMBIO, { detail: valido }));
}
