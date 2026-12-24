/**
 * Borrado de los datos que la app guarda en el teléfono.
 *
 * Todo lo que Vecino Seguro guarda en el navegador lleva el prefijo `vecino-seguro:`
 * (reportes, Círculo, alias, respuestas de sismos, avisos ya vistos). Borrar por prefijo
 * evita tener una lista que se quede atrás cuando se agrega una clave nueva.
 *
 * Recibe los almacenes por parámetro para probarlo sin navegador.
 */

export const PREFIJO_DATOS_LOCALES = "vecino-seguro:";

export interface AlmacenBorrable {
  readonly length: number;
  key(indice: number): string | null;
  removeItem(clave: string): void;
}

/** Quita las claves de la app de un almacén y devuelve cuántas quitó. */
export function borrarClavesDeLaApp(almacen: AlmacenBorrable): number {
  const claves: string[] = [];
  for (let i = 0; i < almacen.length; i += 1) {
    const clave = almacen.key(i);
    if (clave?.startsWith(PREFIJO_DATOS_LOCALES)) claves.push(clave);
  }
  for (const clave of claves) almacen.removeItem(clave);
  return claves.length;
}

/** Borra los datos de la app del teléfono. Devuelve false si el navegador no deja tocarlos. */
export function borrarDatosLocales(
  almacenes: readonly AlmacenBorrable[] = tomarAlmacenes(),
): boolean {
  try {
    for (const almacen of almacenes) borrarClavesDeLaApp(almacen);
    return true;
  } catch {
    return false;
  }
}

function tomarAlmacenes(): AlmacenBorrable[] {
  if (typeof window === "undefined") return [];
  return [window.localStorage, window.sessionStorage];
}

/**
 * Si hay que crear el alias y la clave locales en esta pantalla. Con la pantalla de
 * «Borrar mis datos» abierta no: lo recién borrado no debe reaparecer al instante (V1-025).
 * En cuanto la persona va a otra pantalla, se crean como siempre.
 */
export function debeCrearIdentidad(pathname: string | null, idCuenta: string | null): boolean {
  if (idCuenta) return true;
  return pathname !== "/borrar-cuenta";
}
