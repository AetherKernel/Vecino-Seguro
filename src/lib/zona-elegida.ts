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

export function guardarZonaElegida(
  distrito: string | null,
  almacen: Almacen | null = almacenDelNavegador(),
): void {
  if (!almacen) return;
  try {
    if (distrito && listaDistritos().includes(distrito)) {
      almacen.setItem(CLAVE_ZONA_ELEGIDA, distrito);
    } else {
      almacen.removeItem(CLAVE_ZONA_ELEGIDA);
    }
  } catch {
    // Sin almacenamiento la elección dura hasta cerrar la pestaña: molesto, no roto.
  }
}
