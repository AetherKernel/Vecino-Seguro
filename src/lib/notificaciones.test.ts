import { describe, expect, it, vi } from "vitest";
import {
  mostrarNotificacion,
  pedirPermisoNotificaciones,
  permisoNotificaciones,
  RUTA_SERVICE_WORKER,
  type EntornoNotificaciones,
} from "./notificaciones";

const OPCIONES = { body: "Actividad sospechosa a 120 m", tag: "circulo-c1" };

/** Un `Notification` como el de un celular: con permiso, pero el constructor lanza TypeError. */
function notificacionDeCelular(permission: NotificationPermission = "granted") {
  const clase = vi.fn(function () {
    throw new TypeError("Illegal constructor");
  });
  return Object.assign(clase, {
    permission,
    requestPermission: vi.fn().mockResolvedValue(permission),
  }) as unknown as NonNullable<EntornoNotificaciones["Notification"]>;
}

/** Un `Notification` de escritorio: el constructor funciona. */
function notificacionDeEscritorio(permission: NotificationPermission = "granted") {
  const clase = vi.fn(function () {
    return {};
  });
  return Object.assign(clase, {
    permission,
    requestPermission: vi.fn().mockResolvedValue(permission),
  }) as unknown as NonNullable<EntornoNotificaciones["Notification"]>;
}

function conServiceWorker(showNotification = vi.fn().mockResolvedValue(undefined)) {
  return {
    showNotification,
    serviceWorker: {
      register: vi.fn().mockResolvedValue({}),
      ready: Promise.resolve({ showNotification }),
    },
  };
}

describe("mostrarNotificacion", () => {
  it("en el celular usa el service worker y no toca el constructor que lanza", async () => {
    const Notification = notificacionDeCelular();
    const sw = conServiceWorker();

    const mostrada = await mostrarNotificacion("Reporte cerca de Ana", OPCIONES, {
      Notification,
      serviceWorker: sw.serviceWorker,
    });

    expect(mostrada).toBe(true);
    expect(sw.serviceWorker.register).toHaveBeenCalledWith(RUTA_SERVICE_WORKER);
    expect(sw.showNotification).toHaveBeenCalledWith("Reporte cerca de Ana", OPCIONES);
    expect(Notification).not.toHaveBeenCalled();
  });

  it("si el constructor lanza y no hay service worker, devuelve false sin lanzar", async () => {
    const mostrada = await mostrarNotificacion("Reporte cerca de Ana", OPCIONES, {
      Notification: notificacionDeCelular(),
    });
    expect(mostrada).toBe(false);
  });

  it("si el service worker falla, prueba el constructor de escritorio", async () => {
    const Notification = notificacionDeEscritorio();
    const mostrada = await mostrarNotificacion("Reporte cerca de Ana", OPCIONES, {
      Notification,
      serviceWorker: {
        register: vi.fn().mockRejectedValue(new Error("sin soporte")),
        ready: new Promise(() => undefined),
      },
    });

    expect(mostrada).toBe(true);
    expect(Notification).toHaveBeenCalledWith("Reporte cerca de Ana", OPCIONES);
  });

  it("si showNotification falla y el constructor tambien, devuelve false", async () => {
    const sw = conServiceWorker(vi.fn().mockRejectedValue(new TypeError("no")));
    const mostrada = await mostrarNotificacion("Reporte cerca de Ana", OPCIONES, {
      Notification: notificacionDeCelular(),
      serviceWorker: sw.serviceWorker,
    });
    expect(mostrada).toBe(false);
  });

  it("sin permiso o sin soporte no muestra nada", async () => {
    const sw = conServiceWorker();
    for (const permiso of ["default", "denied"] as const) {
      const mostrada = await mostrarNotificacion("x", OPCIONES, {
        Notification: notificacionDeEscritorio(permiso),
        serviceWorker: sw.serviceWorker,
      });
      expect(mostrada).toBe(false);
    }
    expect(await mostrarNotificacion("x", OPCIONES, {})).toBe(false);
    expect(sw.showNotification).not.toHaveBeenCalled();
  });
});

describe("permisos", () => {
  it("sin la API dice que no hay soporte", async () => {
    expect(permisoNotificaciones({})).toBe("no_soportado");
    expect(await pedirPermisoNotificaciones({})).toBe("no_soportado");
  });

  it("lee el permiso y lo pide", async () => {
    const Notification = notificacionDeEscritorio("default");
    expect(permisoNotificaciones({ Notification })).toBe("default");

    (Notification.requestPermission as ReturnType<typeof vi.fn>).mockResolvedValue("granted");
    expect(await pedirPermisoNotificaciones({ Notification })).toBe("granted");
  });

  it("si el navegador no devuelve nada o lanza, lee el permiso actual", async () => {
    const Notification = notificacionDeEscritorio("denied");
    (Notification.requestPermission as ReturnType<typeof vi.fn>).mockResolvedValue(undefined);
    expect(await pedirPermisoNotificaciones({ Notification })).toBe("denied");

    (Notification.requestPermission as ReturnType<typeof vi.fn>).mockRejectedValue(new Error("x"));
    expect(await pedirPermisoNotificaciones({ Notification })).toBe("denied");
  });
});
