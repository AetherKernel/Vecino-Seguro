import { readFileSync } from "node:fs";
import { SessionProvider, useSession } from "next-auth/react";
import { createElement } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { preguntarSesion, recuperarSesion } from "@/lib/sesion-perdida";
import { useSesionSinComprobar } from "./useSesionSinComprobar";

// next-auth se queda con `console.error` al cargarse: se calla antes, o cada corte simulado llena la salida.
vi.hoisted(() => {
  console.error = () => undefined;
});

/** React y next-auth de verdad, sin navegador: la pantalla no dibuja nada, así que basta un contenedor vacío. */
let visto: { estado: string; aviso: boolean };
const Pantalla = () => {
  const { status } = useSession();
  visto = { estado: status, aviso: useSesionSinComprobar() };
  return null;
};

const SESION = { user: { id: "u-1" }, expires: "2027-01-01" };
type Servidor = "con_sesion" | "sin_sesion" | "sin_red" | "error" | "portal";
let servidor: Servidor;
const contestar = async (): Promise<Response> => {
  switch (servidor) {
    case "con_sesion":
      return Response.json(SESION);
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
let ventana: EventTarget;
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

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "Date"] });
  servidor = "con_sesion";
  pedir.mockReset().mockImplementation(contestar);
  documento = Object.assign(new EventTarget(), { nodeType: 9, visibilityState: "visible", activeElement: null });
  ventana = Object.assign(new EventTarget(), { document: documento, HTMLIFrameElement: class {} });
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
  flushSync(() => raiz.render(createElement(SessionProvider, null, createElement(Pantalla))));
  await asentar();
  expect(visto).toEqual({ estado: "authenticated", aviso: false });
  await pasa(60_000);
});
afterEach(async () => {
  flushSync(() => raiz.unmount());
  await asentar();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("sesión perdida por un corte de red al volver a la app", () => {
  it.each<Servidor>(["sin_red", "error", "portal"])("con %s lo dice, y al volver la red la recupera sola", async (falla) => {
    servidor = falla;
    await volverALaApp();
    expect(visto).toEqual({ estado: "unauthenticated", aviso: true });
    servidor = "con_sesion";
    ventana.dispatchEvent(new Event("online"));
    await asentar();
    expect(visto).toEqual({ estado: "authenticated", aviso: false });
  });

  it("la recupera también al volver a la vista, y a los 30 s sin que pase nada", async () => {
    servidor = "sin_red";
    await volverALaApp();
    servidor = "con_sesion";
    await volverALaApp();
    expect(visto).toEqual({ estado: "authenticated", aviso: false });

    await pasa(60_000);
    servidor = "sin_red";
    await volverALaApp();
    expect(visto.aviso).toBe(true);
    servidor = "con_sesion";
    await pasa(30_000);
    await asentar();
    expect(visto).toEqual({ estado: "authenticated", aviso: false });
  });

  it("si el servidor contesta que no hay sesión, se le cree: ni aviso ni más preguntas", async () => {
    servidor = "sin_red";
    await volverALaApp();
    servidor = "sin_sesion";
    await pasa(30_000);
    await asentar();
    expect(visto).toEqual({ estado: "unauthenticated", aviso: false });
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
    expect(visto).toEqual({ estado: "unauthenticated", aviso: true });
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
    expect(avisar).toHaveBeenCalledWith(true);
    expect(pedir).toHaveBeenCalledTimes(2);
    expect(releer).not.toHaveBeenCalled();
    parar();
    const hasta = pedir.mock.calls.length;
    await pasa(60_000);
    expect(pedir).toHaveBeenCalledTimes(hasta);
  });
});

describe("el aviso y la consulta de login", () => {
  const leer = (archivo: string) => readFileSync(new URL(archivo, import.meta.url), "utf8").replaceAll("\r\n", "\n");

  it("el aviso va en todas las pantallas, por fuera de las puertas", () => {
    expect(leer("./SesionProvider.tsx")).toMatch(/<SessionProvider>\s*<AvisoSesion \/>\s*\{children\}/);
    expect(leer("./AvisoSesion.tsx")).toContain(
      "No pudimos comprobar tu sesión. Si compartías tu ubicación, ahora no se está enviando.",
    );
  });

  it("si la consulta de proveedores falla no se toma como «sin login»: los contactos cambiarían de dueño", () => {
    expect(leer("./SesionProvider.tsx")).toMatch(/if \(!r\.ok\) throw new Error/);
    expect(leer("./SesionProvider.tsx")).not.toContain("r.ok ? r.json() : null");
  });
});
