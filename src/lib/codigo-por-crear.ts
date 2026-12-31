/**
 * El nombre y el teléfono de un código que no se pudo crear porque la sesión se cerró: entrar con Google recarga la
 * app. Se guardan en esta pestaña y con su cuenta, sirven una vez y caducan.
 */
const CLAVE = "vecino-seguro:codigo-por-crear";
/** Lo que se espera a quien elige la cuenta y recuerda la clave (como `SALIDA_VALE_MS`). */
export const CODIGO_POR_CREAR_VALE_MS = 10 * 60_000;
/** Como función: con el almacenamiento bloqueado, nombrar `sessionStorage` ya lanza un error. */
type Almacen = () => Pick<Storage, "getItem" | "setItem" | "removeItem">;

export interface CodigoPorCrear {
  nombre: string;
  telefono: string;
}

export function anotarCodigo(almacen: Almacen, dueno: string, datos: CodigoPorCrear, ahora: number): void {
  try {
    const { nombre, telefono } = datos;
    almacen().setItem(CLAVE, JSON.stringify({ dueno, nombre, telefono, en: ahora }));
  } catch {
    // Sin sessionStorage hay que escribirlo otra vez.
  }
}

/** Lo que esa cuenta dejó a medias, o `null`. Se borra al leerlo, también si era de otra cuenta. */
export function tomarCodigo(almacen: Almacen, dueno: string, ahora: number): CodigoPorCrear | null {
  try {
    const guardado = almacen().getItem(CLAVE);
    almacen().removeItem(CLAVE);
    if (guardado === null) return null;
    const { en, nombre, telefono, ...resto } = JSON.parse(guardado) as Record<string, unknown>;
    if (resto.dueno !== dueno || typeof en !== "number" || ahora < en || ahora - en > CODIGO_POR_CREAR_VALE_MS) return null;
    return typeof nombre === "string" && typeof telefono === "string" ? { nombre, telefono } : null;
  } catch {
    return null;
  }
}
