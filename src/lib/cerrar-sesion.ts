import { getCsrfToken, signOut } from "next-auth/react";
import { olvidarBorrador } from "./borrador-reporte";
import { borrarNotasDeSalida } from "./notas-de-salida";
import { conPlazo } from "./plazo";

const PLAZO_MS = 10_000;

export const SESION_SIN_CERRAR =
  "No pudimos cerrar tu sesión. Revisa tu conexión y vuelve a intentar.";

/** Inicio, con la marca que hace decir «Cerraste tu sesión» al llegar: salir recarga la app. */
export const INICIO_TRAS_SALIR = "/?sesion=cerrada";

/** Si se llega de cerrar la sesión, la dirección ya sin la marca; si no, null. */
export function direccionTrasSalir(href: string): URL | null {
  const url = new URL(href);
  if (url.searchParams.get("sesion") !== "cerrada") return null;
  url.searchParams.delete("sesion");
  return url;
}

/** A dónde iba quien pidió salir y no pudo; null si nadie lo pidió en esta carga. */
let pendiente: string | null = null;

export const cierrePendiente = (): string | null => pendiente;
export const olvidarCierrePendiente = (): void => void (pendiente = null);

/**
 * Cierra la sesión y va a `redirectTo`. Falla si no se pudo: `signOut` sin red lanza un error que nadie
 * veía. Queda anotado que se pidió, para que al volver la red se termine de salir en vez de recuperar la
 * sesión y volver a enviar la ubicación (`sesion-perdida.ts`).
 */
export async function cerrarSesion({ redirectTo }: { redirectTo: string }): Promise<void> {
  pendiente = redirectTo;
  olvidarBorrador();
  borrarNotasDeSalida(() => window.localStorage);
  await conPlazo(
    (async () => {
      // Sin este código el servidor no cierra nada, aunque `signOut` navegue como si lo hubiera hecho.
      if (!(await getCsrfToken())) throw new Error("sin respuesta del servidor");
      await signOut({ redirectTo });
    })(),
    PLAZO_MS,
  );
}
