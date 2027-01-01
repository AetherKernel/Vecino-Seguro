import { createElement, type FunctionComponent } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

/** React de verdad, sin navegador: las pantallas no dibujan nada, así que basta un contenedor vacío. */
vi.mock("@/components/proveedores/UbicacionProvider", () => ({
  useUbicacion: () => ({ coordenada: { lat: -12.04, lng: -77.04 } }),
}));
const { AlarmaSismo } = await import("./AlarmaSismo");
const { useSismosOficiales } = await import("./useSismosOficiales");

const vibrar = vi.fn<(patron: number[]) => boolean>();
const pedir = vi.fn<() => Promise<Response>>();
/** En cada dibujo de Inicio, si la tarjeta de la alarma estaba. */
let tarjetas: boolean[] = [];

const Mapa = () => {
  useSismosOficiales();
  return null;
};
const Inicio = () => {
  tarjetas.push(AlarmaSismo() !== null);
  return null;
};

let raiz: ReturnType<typeof createRoot>;
const mostrar = async (Pantalla: FunctionComponent | null) => {
  flushSync(() => raiz.render(Pantalla && createElement(Pantalla)));
  await vi.advanceTimersByTimeAsync(10);
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "Date"] });
  tarjetas = [];
  vibrar.mockReset().mockReturnValue(true);
  pedir.mockReset().mockImplementation(async () =>
    Response.json({
      sismos: [
        {
          id: "a",
          magnitud: 6,
          tipoMagnitud: "ML",
          ocurridoEn: Date.now() - 60_000,
          epicentro: { lat: -12.1, lng: -77.1 },
          referencia: "Lima",
          fuente: "IGP",
        },
      ],
      consultadoEn: Date.now(),
      degradado: false,
    }),
  );
  const datos = new Map<string, string>();
  const almacen = {
    getItem: (k: string) => datos.get(k) ?? null,
    setItem: (k: string, v: string) => void datos.set(k, v),
  };
  const documento = Object.assign(new EventTarget(), {
    nodeType: 9,
    visibilityState: "visible",
    activeElement: null,
  });
  vi.stubGlobal("fetch", pedir);
  vi.stubGlobal("navigator", { vibrate: vibrar });
  vi.stubGlobal("document", documento);
  vi.stubGlobal("window", {
    document: documento,
    localStorage: almacen,
    sessionStorage: almacen,
    // React la busca al mirar qué elemento tiene el foco.
    HTMLIFrameElement: class {},
  });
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
  vi.useRealTimers();
  // Lo que React dejó programado termina antes de quitarle `window`.
  await new Promise((listo) => setTimeout(listo, 5));
  vi.unstubAllGlobals();
});

it("del Mapa a Inicio, la tarjeta sale desde el primer dibujo, no parpadea y no se vuelve a pedir", async () => {
  await mostrar(Mapa);
  expect(pedir).toHaveBeenCalledTimes(1);
  await mostrar(Inicio);
  expect(tarjetas.length).toBeGreaterThan(0);
  expect(tarjetas).not.toContain(false);
  expect(vibrar).toHaveBeenCalledTimes(1);
  expect(pedir).toHaveBeenCalledTimes(1);
});

it("rechazada al abrir Inicio, vibra al volver desde el Mapa o en la lectura siguiente, una sola vez (V2-184)", async () => {
  vibrar.mockReturnValueOnce(false);
  await mostrar(Inicio);
  expect(vibrar).toHaveBeenCalledTimes(1);
  await mostrar(Mapa);
  await mostrar(Inicio);
  expect(pedir).toHaveBeenCalledTimes(1);
  expect(vibrar).toHaveBeenCalledTimes(2);
  await vi.advanceTimersByTimeAsync(5 * 60_000);
  expect(pedir).toHaveBeenCalledTimes(3);
  expect(vibrar).toHaveBeenCalledTimes(2);
});

it("si ninguna pantalla los usa, se para; y al volver se lee de nuevo", async () => {
  await mostrar(Inicio);
  await mostrar(null);
  await vi.advanceTimersByTimeAsync(10 * 60_000);
  expect(pedir).toHaveBeenCalledTimes(1);
  await mostrar(Inicio);
  expect(pedir).toHaveBeenCalledTimes(2);
});
