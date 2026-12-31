/**
 * De qué aviso se salió hacia Google. Si la persona cancela, el login vuelve a Inicio con `?error=` y sin decir de
 * dónde venía: con esto se la lleva otra vez al aviso (ADR-168). Se guardan solo el id y la hora, en esta pestaña; el
 * destino lo arma `rutaDeAviso`. Sirve una vez, caduca y se olvida al salir desde otro botón (`useEntrarConGoogle`).
 */
import { idDeEnlace, rutaDeAviso } from "./enlace";

const CLAVE = "vecino-seguro:aviso-antes-de-google";
/** Alcanza para elegir la cuenta y recordar la clave. Después, volver a Inicio extraña menos. */
export const SALIDA_VALE_MS = 10 * 60_000;
/** Como función: con el almacenamiento bloqueado, nombrar `sessionStorage` ya lanza un error. */
type Almacen = () => Pick<Storage, "getItem" | "setItem" | "removeItem">;

export function anotarSalida(almacen: Almacen, idReporte: string, ahora: number): void {
  try {
    almacen().setItem(CLAVE, JSON.stringify({ id: idReporte, en: ahora }));
  } catch {
    // Sin sessionStorage, quien cancela se queda en Inicio: el acceso funciona igual.
  }
}

/** Se sale a Google desde otro lado: si se cancela, ya no toca volver al aviso de antes (V2-154). */
export function olvidarSalida(almacen: Almacen): void {
  try {
    almacen().removeItem(CLAVE);
  } catch {
    // Con el almacenamiento bloqueado tampoco se anotó nada.
  }
}

/** La ruta del aviso si el login falló, o `null`. Se borra en cada carga, también si el login salió bien. */
export function vueltaTrasFallo(almacen: Almacen, fallo: boolean, ahora: number): string | null {
  try {
    const guardado = almacen().getItem(CLAVE);
    almacen().removeItem(CLAVE);
    if (!fallo || guardado === null) return null;
    const { id, en } = JSON.parse(guardado) as { id?: unknown; en?: unknown };
    if (typeof id !== "string" || typeof en !== "number") return null;
    if (ahora < en || ahora - en > SALIDA_VALE_MS) return null;
    const ruta = rutaDeAviso(id);
    // La misma regla con la que el Mapa lee la dirección.
    return idDeEnlace(ruta.slice(ruta.indexOf("?"))) === id ? ruta : null;
  } catch {
    return null;
  }
}
