import { readFileSync } from "node:fs";
import { SessionProvider, useSession } from "next-auth/react";
import { createElement } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { anotarFoto, DURA_FUERA_MS, escribirBorrador, leerBorrador, olvidarBorrador } from "@/lib/borrador-reporte";
import { cerrarSesion, cierrePendiente, olvidarCierrePendiente } from "@/lib/cerrar-sesion";
import { preguntarSesion, recuperarSesion } from "@/lib/sesion-perdida";
import { useEstadoDeSesion } from "./useEstadoDeSesion";

let ruta = "/reportar";
vi.mock("next/navigation", () => ({ usePathname: () => ruta }));

// next-auth se queda con `console.error` al cargarse: se calla antes, o cada corte simulado llena la salida.
vi.hoisted(() => {
  console.error = () => undefined;
});

/** React y next-auth de verdad, sin navegador: la pantalla no dibuja nada, así que basta un contenedor vacío. */
let visto: { estado: string; aviso: string };
const Pantalla = () => {
  const { status } = useSession();
  visto = { estado: status, aviso: useEstadoDeSesion(true).estado };
  return null;
};

const SESION = { user: { id: "u-1" }, expires: "2027-01-01" };
type Servidor = "con_sesion" | "sin_sesion" | "sin_red" | "error" | "portal";
let servidor: Servidor;
let idDeCuenta = "u-1";
const contestar = async (url?: unknown): Promise<Response> => {
  if (servidor === "con_sesion" && String(url).includes("/csrf")) return Response.json({ csrfToken: "x" });
  if (servidor === "con_sesion" && String(url).includes("/signout")) {
    servidor = "sin_sesion";
    return Response.json({ url: "/" });
  }
  switch (servidor) {
    case "con_sesion":
      return Response.json({ ...SESION, user: { id: idDeCuenta } });
    case "sin_sesion":
      return Response.json(null);
    case "error":
      return Response.json({ message: "falló" }, { status: 500 });
    case "portal":
      // El wifi que pide aceptar condiciones contesta 200 con su propia página.
      return new Response("<html></html>");
    case "sin_red":
      throw new TypeError("Failed to fetch");
  }
};
const pedir = vi.fn(contestar);

let raiz: ReturnType<typeof createRoot>;
let ventana: EventTarget & { location: { href: string }; localStorage: unknown };
/** Lo que guarda el teléfono: las claves del Círculo dicen si aquí entró alguien. */
let guardado: [string, string][];
let documento: EventTarget & { visibilityState: string };
const pasa = (ms = 0) => vi.advanceTimersByTimeAsync(ms);
/** Los avisos entre ventanas viajan fuera de los temporizadores: se les da tiempo real. */
const asentar = async () => {
  for (let i = 0; i < 8; i += 1) {
    await new Promise((listo) => setImmediate(listo));
    await pasa();
  }
};
const volverALaApp = async () => {
  documento.dispatchEvent(new Event("visibilitychange"));
  await asentar();
};

const abrirLaApp = async () => {
  flushSync(() => raiz.render(createElement(SessionProvider, null, createElement(Pantalla))));
  await asentar();
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "Date"] });
  servidor = "con_sesion";
  idDeCuenta = "u-1";
  guardado = [];
  olvidarBorrador();
  olvidarCierrePendiente();
  pedir.mockReset().mockImplementation(contestar);
  documento = Object.assign(new EventTarget(), { nodeType: 9, visibilityState: "visible", activeElement: null });
  ventana = Object.assign(new EventTarget(), {
    document: documento,
    HTMLIFrameElement: class {},
    location: { href: "/cuenta" },
    localStorage: {
      get length() {
        return guardado.length;
      },
      key: (i: number) => guardado[i]?.[0] ?? null,
      getItem: (clave: string) => guardado.find(([c]) => c === clave)?.[1] ?? null,
    },
  });
  vi.stubGlobal("fetch", pedir);
  vi.stubGlobal("document", documento);
  vi.stubGlobal("window", ventana);
  const contenedor = Object.assign(new EventTarget(), {
    nodeType: 1,
    nodeName: "DIV",
    tagName: "DIV",
    namespaceURI: "http://www.w3.org/1999/xhtml",
    ownerDocument: documento,
    textContent: "",
  });
  raiz = createRoot(contenedor as unknown as Element);
});
afterEach(async () => {
  flushSync(() => raiz.unmount());
  await asentar();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const abrirConSesion = async () => {
  await abrirLaApp();
  expect(visto).toEqual({ estado: "authenticated", aviso: "normal" });
  await pasa(60_000);
};

describe("sesión perdida por un corte de red al volver a la app", () => {
  beforeEach(abrirConSesion);

  it.each<Servidor>(["sin_red", "error", "portal"])("con %s lo dice, y al volver la red la recupera sola", async (falla) => {
    servidor = falla;
    await volverALaApp();
    expect(visto).toEqual({ estado: "unauthenticated", aviso: "sin_comprobar" });
    servidor = "con_sesion";
    ventana.dispatchEvent(new Event("online"));
    await asentar();
    expect(visto).toEqual({ estado: "authenticated", aviso: "normal" });
  });

  it("la recupera también al volver a la vista, y a los 30 s sin que pase nada", async () => {
    servidor = "sin_red";
    await volverALaApp();
    servidor = "con_sesion";
    await volverALaApp();
    expect(visto).toEqual({ estado: "authenticated", aviso: "normal" });

    await pasa(60_000);
    servidor = "sin_red";
    await volverALaApp();
    expect(visto.aviso).toBe("sin_comprobar");
    servidor = "con_sesion";
    await pasa(30_000);
    await asentar();
    expect(visto).toEqual({ estado: "authenticated", aviso: "normal" });
  });

  it("si con el aviso a la vista el servidor contesta que no hay sesión, se dice y no se pregunta más", async () => {
    servidor = "sin_red";
    await volverALaApp();
    servidor = "sin_sesion";
    await pasa(30_000);
    await asentar();
    expect(visto).toEqual({ estado: "unauthenticated", aviso: "cerrada" });
    const hasta = pedir.mock.calls.length;
    await pasa(5 * 60_000);
    ventana.dispatchEvent(new Event("online"));
    await volverALaApp();
    expect(pedir).toHaveBeenCalledTimes(hasta);
  });

  it("mientras no contesta sigue diciéndolo, y nunca se da por buena la sesión", async () => {
    servidor = "sin_red";
    await volverALaApp();
    await pasa(10 * 60_000);
    await asentar();
    expect(visto).toEqual({ estado: "unauthenticated", aviso: "sin_comprobar" });
  });

  it("con la red colgada el aviso sale a los 8 s, y si vuelve la red mientras tanto se repite enseguida", async () => {
    pedir.mockImplementation(() => new Promise<Response>(() => undefined));
    pedir.mockClear();
    const avisar = vi.fn();
    const releer = vi.fn(async () => SESION);
    const parar = recuperarSesion({ preguntar: preguntarSesion, releer, avisar });
    await pasa(7_999);
    expect(avisar).not.toHaveBeenCalled();
    ventana.dispatchEvent(new Event("online"));
    expect(pedir).toHaveBeenCalledTimes(1);
    await pasa(1);
    expect(avisar).toHaveBeenCalledWith("sin_comprobar");
    expect(pedir).toHaveBeenCalledTimes(2);
    expect(releer).not.toHaveBeenCalled();
    parar();
    const hasta = pedir.mock.calls.length;
    await pasa(60_000);
    expect(pedir).toHaveBeenCalledTimes(hasta);
  });
});

describe("si la primera consulta falla al abrir la app", () => {
  const CIRCULO = `vecino-seguro:circulo:v1:0x${"a".repeat(40)}`;

  it("reintenta; el aviso sale solo si el teléfono guarda un Círculo con cuenta", async () => {
    servidor = "sin_red";
    guardado = [["vecino-seguro:circulo:v1", "[1]"], [CIRCULO, "[]"]];
    await abrirLaApp();
    expect(visto).toEqual({ estado: "unauthenticated", aviso: "normal" });
    servidor = "con_sesion";
    await pasa(30_000);
    await asentar();
    expect(visto).toEqual({ estado: "authenticated", aviso: "normal" });
  });

  it("con un Círculo guardado lo dice, y al volver la red entra sola", async () => {
    servidor = "sin_red";
    guardado = [[CIRCULO, '[{"nombre":"Ana"}]']];
    await abrirLaApp();
    expect(visto.aviso).toBe("sin_comprobar");
    servidor = "con_sesion";
    ventana.dispatchEvent(new Event("online"));
    await asentar();
    expect(visto).toEqual({ estado: "authenticated", aviso: "normal" });
  });

  it("si resulta que no había sesión, no dice que se cerró", async () => {
    servidor = "sin_red";
    guardado = [[CIRCULO, '[{"nombre":"Ana"}]']];
    await abrirLaApp();
    expect(visto.aviso).toBe("sin_comprobar");
    servidor = "sin_sesion";
    await pasa(30_000);
    await asentar();
    expect(visto).toEqual({ estado: "unauthenticated", aviso: "normal" });
  });

  it("a un visitante el servidor le contesta que no hay sesión: una pregunta más y ningún aviso", async () => {
    servidor = "sin_sesion";
    guardado = [[CIRCULO, '[{"nombre":"Ana"}]']];
    await abrirLaApp();
    const hasta = pedir.mock.calls.length;
    await pasa(5 * 60_000);
    expect(visto).toEqual({ estado: "unauthenticated", aviso: "normal" });
    expect(pedir).toHaveBeenCalledTimes(hasta);
  });
});

describe("cerrar sesión sin red", () => {
  beforeEach(abrirConSesion);

  it("falla en vez de callar, y al volver la red termina de salir: no recupera la sesión", async () => {
    servidor = "sin_red";
    await expect(cerrarSesion({ redirectTo: "/" })).rejects.toThrow();
    expect(cierrePendiente()).toBe("/");
    await volverALaApp();
    expect(visto).toEqual({ estado: "unauthenticated", aviso: "sin_comprobar" });
    servidor = "con_sesion";
    ventana.dispatchEvent(new Event("online"));
    await asentar();
    expect(servidor).toBe("sin_sesion");
    expect(visto.estado).toBe("unauthenticated");
    expect(ventana.location.href).toBe("/");
  });

  it("si después la sesión se confirma, otro corte ya no la cierra: se recupera, con el aviso a medio llenar", async () => {
    servidor = "sin_red";
    await cerrarSesion({ redirectTo: "/" }).catch(() => undefined);
    servidor = "con_sesion";
    await volverALaApp();
    expect(cierrePendiente()).toBeNull();
    escribirBorrador("u-1", { descripcion: "Poste caído" });

    await pasa(60_000);
    servidor = "sin_red";
    await volverALaApp();
    expect(visto.estado).toBe("unauthenticated");
    servidor = "con_sesion";
    ventana.dispatchEvent(new Event("online"));
    await asentar();
    expect(visto).toEqual({ estado: "authenticated", aviso: "normal" });
    expect(leerBorrador("u-1").descripcion).toBe("Poste caído");
  });

  it("con la red colgada no se queda en «Cerrando…»", async () => {
    pedir.mockImplementation(() => new Promise<Response>(() => undefined));
    const cierre = expect(cerrarSesion({ redirectTo: "/" })).rejects.toThrow();
    await pasa(10_000);
    await cierre;
  });

  it("los dos botones usan ese cierre y lo cuentan; nadie llama a signOut por su cuenta", () => {
    const leer = (archivo: string) => readFileSync(new URL(archivo, import.meta.url), "utf8");
    for (const pantalla of ["../cuenta/AccesoGoogle.tsx", "../consentimiento/PuertaConsentimiento.tsx"]) {
      expect(leer(pantalla)).toContain("useCerrarSesion()");
      expect(leer(pantalla)).toMatch(/\{problema \? \(\s*<div role="alert"/);
      expect(leer(pantalla)).not.toContain("signOut");
    }
    expect(leer("../cuenta/BorrarCuenta.tsx")).toContain("cerrarSesion({ redirectTo:");
    expect(leer("../cuenta/BorrarCuenta.tsx")).not.toContain("signOut");
  });
});

describe("el aviso a medio llenar", () => {
  beforeEach(abrirConSesion);
  const foto = new File(["x"], "foto.jpg");
  const VACIO = { categoria: null, descripcion: "", archivo: null, enDuda: null, envio: null, retomado: false };

  it("sigue ahí cuando la sesión vuelve tras un corte, y solo para esa cuenta", async () => {
    escribirBorrador("u-1", { categoria: "infraestructura", descripcion: "Poste caído" });
    servidor = "sin_red";
    await volverALaApp();
    anotarFoto("u-1", foto);
    expect(leerBorrador(null)).toEqual(VACIO);
    servidor = "con_sesion";
    await volverALaApp();
    expect(visto.estado).toBe("authenticated");
    expect(leerBorrador("u-1")).toEqual({
      ...VACIO,
      categoria: "infraestructura",
      descripcion: "Poste caído",
      archivo: foto,
    });
    expect(leerBorrador("u-2")).toEqual(VACIO);
  });

  it("se olvida si entra otra cuenta, si el servidor dice que no hay sesión y al cerrarla", async () => {
    escribirBorrador("u-1", { descripcion: "Poste caído" });
    idDeCuenta = "u-2";
    await volverALaApp();
    expect(leerBorrador("u-1")).toEqual(VACIO);

    await pasa(60_000);
    escribirBorrador("u-2", { descripcion: "Bache" });
    servidor = "sin_sesion";
    await volverALaApp();
    expect(visto.estado).toBe("unauthenticated");
    expect(leerBorrador("u-2")).toEqual(VACIO);

    escribirBorrador("u-2", { descripcion: "Bache" });
    servidor = "sin_red";
    await cerrarSesion({ redirectTo: "/" }).catch(() => undefined);
    expect(leerBorrador("u-2")).toEqual(VACIO);
  });

  it("una foto que se termina de preparar tarde no revive un aviso ya olvidado", () => {
    anotarFoto("u-1", foto);
    expect(leerBorrador("u-1")).toEqual(VACIO);
  });

  it("no se escribe en el teléfono, y se olvida al publicar y al empezar de nuevo", () => {
    const leer = (archivo: string) => readFileSync(new URL(archivo, import.meta.url), "utf8");
    expect(leer("../../lib/borrador-reporte.ts")).not.toMatch(/localStorage|sessionStorage|indexedDB/);
    const flujo = leer("../reportar/FlujoReporte.tsx");
    expect(flujo).toMatch(/const envio = enviarReporte\(aviso, setEtapa\);[\s\S]{0,200}anotarEnvio\(cuenta, envio, aviso, Date\.now\(\)\);/);
    expect(flujo).toMatch(/const reiniciar = \(\) => \{\s*olvidarBorrador\(\);/);
    // Borrar la cuenta, o el aviso que quedó a medio enviar, también se lleva lo escrito.
    const app = leer("./AppProvider.tsx");
    expect(app).toMatch(/registro\.borrarMisDatos\(identidad\);[\s\S]{0,250}olvidarBorrador\(\);/);
    expect(app).toContain("if (borrado) olvidarSiSeBorro(borrado);");
    // Cada lista que llega puede traer el aviso que quedó en duda (ADR-157).
    expect(app).toContain("useEffect(() => anotarSiSalio(reportes), [reportes]);");
  });

  it("al salir de Reportar sigue ahí un rato, y al volver deja de contar el tiempo (ADR-178)", async () => {
    escribirBorrador("u-1", { categoria: "infraestructura", descripcion: "Poste caído" });
    ruta = "/mapa";
    await volverALaApp();
    await pasa(DURA_FUERA_MS - 60_000);
    ruta = "/reportar";
    await volverALaApp();
    await pasa(DURA_FUERA_MS * 2);
    expect(leerBorrador("u-1")).toMatchObject({ descripcion: "Poste caído", retomado: true });

    ruta = "/mapa";
    await volverALaApp();
    await pasa(DURA_FUERA_MS);
    expect(leerBorrador("u-1")).toEqual(VACIO);
    ruta = "/reportar";
  });
});

describe("el aviso y la consulta de login", () => {
  const leer = (archivo: string) => readFileSync(new URL(archivo, import.meta.url), "utf8").replaceAll("\r\n", "\n");

  it("el aviso va en todas las pantallas, por fuera de las puertas", () => {
    expect(leer("./SesionProvider.tsx")).toMatch(/<SessionProvider>\s*<AvisoSesion conLogin=\{disponible\} \/>\s*\{children\}/);
    expect(leer("./AvisoSesion.tsx")).toContain(
      "No pudimos comprobar tu sesión. Seguimos intentando; revisa tu conexión. Si compartías tu ubicación, ahora no se está enviando.",
    );
  });

  it("mientras está a la vista, lo enfocado no queda debajo", () => {
    expect(leer("./AvisoSesion.tsx")).toContain("data-aviso-sesion");
    expect(leer("../../app/globals.css")).toMatch(/html:has\(\[data-aviso-sesion\]\) \{\s*scroll-padding-top: 8rem;/);
  });

  it("con la letra muy grande en una pantalla baja no se queda pegado: taparía el 105 (V2-074)", () => {
    expect(leer("./AvisoSesion.tsx")).toContain(
      '"sticky top-[min(0px,calc((60dvh-14.5rem)*999))] min-[30rem]:top-0"',
    );
  });

  it("si la consulta de proveedores falla no se toma como «sin login»: los contactos cambiarían de dueño", () => {
    expect(leer("./SesionProvider.tsx")).toMatch(/if \(!r\.ok\) throw new Error/);
    expect(leer("./SesionProvider.tsx")).not.toContain("r.ok ? r.json() : null");
  });
});
