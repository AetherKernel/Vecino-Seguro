/**
 * Avisos del sistema del Circulo de cuidado (ADR-112).
 *
 * En casi todos los navegadores moviles `new Notification()` lanza TypeError: ahi solo
 * se puede mostrar una notificacion desde un service worker con `showNotification()`.
 * Este modulo lo intenta por el service worker (`public/sw.js`), cae a `new Notification()`
 * donde sirve (escritorio) y, si nada funciona, devuelve `false` sin lanzar: el aviso
 * dentro de la app (el panel del Circulo) no depende de esto.
 *
 * Recibe el entorno por parametro para probarlo sin navegador.
 */

export type PermisoNotificacion = NotificationPermission | "no_soportado";

type ConstructorNotificacion = (new (titulo: string, opciones?: NotificationOptions) => unknown) & {
  permission: NotificationPermission;
  requestPermission: () => Promise<NotificationPermission | undefined>;
};

interface RegistroServiceWorker {
  showNotification: (titulo: string, opciones?: NotificationOptions) => Promise<void>;
}

interface ContenedorServiceWorker {
  register: (url: string) => Promise<unknown>;
  ready: Promise<RegistroServiceWorker>;
}

export interface EntornoNotificaciones {
  Notification?: ConstructorNotificacion;
  serviceWorker?: ContenedorServiceWorker;
}

/** Ruta del service worker (esta en `public/`). */
export const RUTA_SERVICE_WORKER = "/sw.js";

/** Si el service worker no queda activo en este tiempo, se prueba el camino de escritorio. */
const ESPERA_SERVICE_WORKER_MS = 4000;

function entornoReal(): EntornoNotificaciones {
  if (typeof window === "undefined") return {};
  return {
    Notification:
      "Notification" in window ? (window.Notification as unknown as ConstructorNotificacion) : undefined,
    serviceWorker:
      "serviceWorker" in navigator
        ? (navigator.serviceWorker as unknown as ContenedorServiceWorker)
        : undefined,
  };
}

export function permisoNotificaciones(
  entorno: EntornoNotificaciones = entornoReal(),
): PermisoNotificacion {
  if (!entorno.Notification) return "no_soportado";
  try {
    return entorno.Notification.permission;
  } catch {
    return "no_soportado";
  }
}

export async function pedirPermisoNotificaciones(
  entorno: EntornoNotificaciones = entornoReal(),
): Promise<PermisoNotificacion> {
  if (!entorno.Notification) return "no_soportado";
  try {
    // Safari antiguo responde por callback y devuelve undefined: se lee el permiso despues.
    const respuesta = await entorno.Notification.requestPermission();
    return respuesta ?? permisoNotificaciones(entorno);
  } catch {
    return permisoNotificaciones(entorno);
  }
}

function conLimite<T>(promesa: Promise<T>, ms: number): Promise<T> {
  let temporizador: ReturnType<typeof setTimeout> | undefined;
  const limite = new Promise<never>((_, rechazar) => {
    temporizador = setTimeout(() => rechazar(new Error("service worker sin activar")), ms);
  });
  return Promise.race([promesa, limite]).finally(() => clearTimeout(temporizador));
}

/** Muestra la notificacion si hay permiso. Nunca lanza: devuelve si se pudo mostrar. */
export async function mostrarNotificacion(
  titulo: string,
  opciones: NotificationOptions,
  entorno: EntornoNotificaciones = entornoReal(),
): Promise<boolean> {
  if (permisoNotificaciones(entorno) !== "granted") return false;

  if (entorno.serviceWorker) {
    try {
      await entorno.serviceWorker.register(RUTA_SERVICE_WORKER);
      const registro = await conLimite(entorno.serviceWorker.ready, ESPERA_SERVICE_WORKER_MS);
      await registro.showNotification(titulo, opciones);
      return true;
    } catch {
      // Sin service worker utilizable: se prueba el constructor directo.
    }
  }

  try {
    if (!entorno.Notification) return false;
    new entorno.Notification(titulo, opciones);
    return true;
  } catch {
    return false;
  }
}
