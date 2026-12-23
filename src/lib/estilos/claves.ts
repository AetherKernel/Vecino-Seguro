/**
 * Lo mínimo para saber si hay estilos propios y borrarlos (ADR-121), sin traer el validador ni
 * la paleta del mapa: lo importa el proveedor de estilo, que está en toda la app, y el resto
 * (leer, guardar, revisar) se descarga solo al hacer falta.
 */

export const CLAVE_ESTILOS_PROPIOS = "vecino-seguro:estilos-propios:v1";

type Almacen = Pick<Storage, "getItem" | "removeItem">;

function almacenLocal(): Almacen | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

export function hayEstilosPropios(almacen: Almacen | null = almacenLocal()): boolean {
  try {
    return Boolean(almacen?.getItem(CLAVE_ESTILOS_PROPIOS));
  } catch {
    return false;
  }
}

/** «Borrar mis datos»: ningún estilo propio queda en el teléfono. */
export function borrarEstilosPropios(almacen: Almacen | null = almacenLocal()): void {
  try {
    almacen?.removeItem(CLAVE_ESTILOS_PROPIOS);
  } catch {
    // Nada que hacer.
  }
}
