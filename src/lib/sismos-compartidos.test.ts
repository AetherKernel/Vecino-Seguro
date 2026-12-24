import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { crearSismosCompartidos } from "./sismos-compartidos";

const MINUTO = 60_000;
const sismo = (id: string) => ({ id, magnitud: 5 });
const respuesta = (ids: string[], degradado = false) =>
  new Response(JSON.stringify({ sismos: ids.map(sismo), consultadoEn: 0, degradado }));

describe("los sismos se piden una vez para todos", () => {
  const pedir = vi.fn<() => Promise<Response>>();
  let pasarA: (estado: DocumentVisibilityState) => void;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    pedir.mockReset().mockImplementation(async () => respuesta(["a"]));
    vi.stubGlobal("fetch", pedir);
    const destino = new EventTarget();
    const documento = {
      visibilityState: "visible",
      addEventListener: destino.addEventListener.bind(destino),
      removeEventListener: destino.removeEventListener.bind(destino),
    };
    vi.stubGlobal("document", documento);
    pasarA = (estado) => {
      documento.visibilityState = estado;
      destino.dispatchEvent(new Event("visibilitychange"));
    };
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });
  const responder = () => vi.advanceTimersByTimeAsync(0);

  it("con la alarma y «Último sismo» a la vez: una al abrir, una al volver y una cada 2 minutos", async () => {
    const fuente = crearSismosCompartidos();
    fuente.suscribir(() => undefined);
    fuente.suscribir(() => undefined);
    expect(pedir).toHaveBeenCalledTimes(1);
    pasarA("hidden");
    await vi.advanceTimersByTimeAsync(60 * MINUTO);
    expect(pedir).toHaveBeenCalledTimes(1);
    pasarA("visible");
    expect(pedir).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(2 * MINUTO - 1);
    expect(pedir).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(1);
    expect(pedir).toHaveBeenCalledTimes(3);
    expect(vi.getTimerCount()).toBe(1);
  });

  it("quien se suma con datos ya leídos los tiene al momento, sin otra petición; y todos se enteran", async () => {
    const fuente = crearSismosCompartidos();
    const primero = vi.fn();
    fuente.suscribir(primero);
    await responder();
    expect(primero).toHaveBeenCalledTimes(1);
    const segundo = vi.fn();
    fuente.suscribir(segundo);
    expect(fuente.leer()).toMatchObject({ sismos: [sismo("a")], cargando: false });
    expect(pedir).toHaveBeenCalledTimes(1);
    pedir.mockImplementation(async () => respuesta(["b"]));
    await vi.advanceTimersByTimeAsync(2 * MINUTO);
    expect(segundo).toHaveBeenCalledTimes(1);
    expect(fuente.leer().sismos).toEqual([sismo("b")]);
  });

  it("si se va uno, el otro sigue; con el último se para y se olvida lo leído", async () => {
    const fuente = crearSismosCompartidos();
    const irse = fuente.suscribir(() => undefined);
    const irseElUltimo = fuente.suscribir(() => undefined);
    await responder();
    irse();
    await vi.advanceTimersByTimeAsync(2 * MINUTO);
    expect(pedir).toHaveBeenCalledTimes(2);
    irseElUltimo();
    await responder();
    expect(vi.getTimerCount()).toBe(0);
    // Un sismo de hace una hora no puede hacer vibrar el teléfono al volver a Inicio.
    expect(fuente.leer()).toMatchObject({ sismos: [], cargando: true });
    pasarA("hidden");
    pasarA("visible");
    expect(pedir).toHaveBeenCalledTimes(2);
    fuente.suscribir(() => undefined);
    expect(pedir).toHaveBeenCalledTimes(3);
  });

  it("si uno se va y otro llega en el mismo momento, sigue lo leído y no se pide otra vez", async () => {
    const fuente = crearSismosCompartidos();
    const irse = fuente.suscribir(() => undefined);
    await responder();
    irse();
    fuente.suscribir(() => undefined);
    await responder();
    expect(fuente.leer()).toMatchObject({ sismos: [sismo("a")], cargando: false });
    expect(pedir).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(1);
  });

  it("una respuesta que llega después de irse no pisa la siguiente", async () => {
    let soltar: (r: Response) => void = () => undefined;
    pedir.mockImplementationOnce(() => new Promise((listo) => (soltar = listo)));
    const fuente = crearSismosCompartidos();
    fuente.suscribir(() => undefined)();
    await responder();
    pedir.mockImplementation(async () => respuesta(["nueva"]));
    fuente.suscribir(() => undefined);
    await responder();
    soltar(respuesta(["vieja"]));
    await responder();
    expect(fuente.leer().sismos).toEqual([sismo("nueva")]);
  });

  it("si falla, deja los sismos que había y lo dice; sin backend (404), no está disponible", async () => {
    const fuente = crearSismosCompartidos();
    fuente.suscribir(() => undefined);
    await responder();
    pedir.mockImplementation(async () => Promise.reject(new TypeError("Failed to fetch")));
    await vi.advanceTimersByTimeAsync(2 * MINUTO);
    expect(fuente.leer()).toMatchObject({ sismos: [sismo("a")], degradado: true, noDisponible: false });
    pedir.mockImplementation(async () => new Response(null, { status: 404 }));
    await vi.advanceTimersByTimeAsync(2 * MINUTO);
    expect(fuente.leer()).toMatchObject({ degradado: true, noDisponible: true, cargando: false });
    pedir.mockImplementation(async () => respuesta(["b"]));
    await vi.advanceTimersByTimeAsync(2 * MINUTO);
    expect(fuente.leer()).toMatchObject({ degradado: false, noDisponible: false });
  });

  it("el hook no pide nada por su cuenta", () => {
    const hook = readFileSync(new URL("../components/sismos/useSismosOficiales.ts", import.meta.url), "utf8");
    expect(hook).toMatch(/useSyncExternalStore\(\s*sismosCompartidos\.suscribir,\s*sismosCompartidos\.leer,/);
    expect(hook).not.toMatch(/fetch\(|setInterval|sondearALaVista/);
  });
});
