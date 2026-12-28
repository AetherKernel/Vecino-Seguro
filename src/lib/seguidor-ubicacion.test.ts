import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GRACIA_SIN_GPS_MS, estadoDeCompartir, puntoVigente } from "./circulo-compartir";
import {
  UBICACION_INICIAL,
  crearSeguidorDeUbicacion,
  type UbicacionDelTelefono,
} from "./seguidor-ubicacion";

const AHORA = 1_754_500_000_000;

/** Un GPS de mentira: cada vigilancia y cada lectura suelta quedan a la espera de lo que se les diga. */
function telefono() {
  const vigilancias = new Map<number, [PositionCallback, PositionErrorCallback]>();
  const sueltas: { bien: PositionCallback; mal: PositionErrorCallback; opciones?: PositionOptions }[] =
    [];
  let siguiente = 1;
  const gps = {
    watchPosition: (bien: PositionCallback, mal?: PositionErrorCallback | null) => {
      vigilancias.set(siguiente, [bien, mal!]);
      return siguiente++;
    },
    clearWatch: (id: number) => void vigilancias.delete(id),
    getCurrentPosition: (
      bien: PositionCallback,
      mal?: PositionErrorCallback | null,
      opciones?: PositionOptions,
    ) => void sueltas.push({ bien, mal: mal!, opciones }),
  };
  let u: UbicacionDelTelefono = UBICACION_INICIAL;
  const seguidor = crearSeguidorDeUbicacion({ gps: () => gps, alCambiar: (x) => (u = x) });
  const lectura = (lat: number) =>
    ({ coords: { latitude: lat, longitude: -77, accuracy: 10 } }) as GeolocationPosition;
  const error = (code: number) => ({ code, PERMISSION_DENIED: 1 }) as GeolocationPositionError;
  return {
    seguidor,
    vigilancias,
    sueltas,
    ahora: () => u,
    vigente: () => puntoVigente(u, Date.now()),
    leer: (lat = -12) => [...vigilancias.values()].forEach(([bien]) => bien(lectura(lat))),
    fallar: (code = 3) => [...vigilancias.values()].forEach(([, mal]) => mal(error(code))),
    lectura,
    error,
  };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(AHORA);
});
afterEach(() => vi.useRealTimers());

describe("el permiso de la ubicación mientras se comparte (ADR-138)", () => {
  it("quitarlo corta enseguida y devolverlo vuelve a seguir, con una sola vigilancia", () => {
    const t = telefono();
    t.seguidor.permisoAlAbrir("granted");
    t.leer();
    expect(t.vigente()).toBe(true);

    t.seguidor.permisoCambio("denied");
    expect(t.vigilancias.size).toBe(0);
    expect(t.vigente()).toBe(false);
    expect(t.ahora().estado).toBe("denegada");

    t.seguidor.permisoCambio("granted");
    t.seguidor.permisoCambio("granted");
    expect(t.vigilancias.size).toBe(1);
    // Todavía no: el punto que había es de antes.
    expect(t.vigente()).toBe(false);
    t.leer(-12.1);
    expect(t.vigente()).toBe(true);
    expect(t.ahora().coordenada?.lat).toBe(-12.1);
  });

  it("restablecerlo también lo quita, y la pantalla ofrece permitirla otra vez", () => {
    const t = telefono();
    t.seguidor.permisoAlAbrir("granted");
    t.leer();
    t.seguidor.permisoCambio("prompt");
    expect(t.vigilancias.size).toBe(0);
    expect(estadoDeCompartir(t.ahora().estado, t.vigente(), null, AHORA)).toBe("esperando_permiso");
  });

  it("pedirla después de restablecerlo vuelve a preguntar, y la vieja sigue siendo la última hasta otra lectura (V2-139)", () => {
    const t = telefono();
    t.seguidor.permisoAlAbrir("granted");
    t.leer(-12);
    t.seguidor.permisoCambio("prompt");
    t.seguidor.seguir();
    expect(t.vigilancias.size).toBe(1);
    expect(t.ahora()).toMatchObject({ estado: "buscando", coordenada: { lat: -12 }, sinLecturaDesde: 0 });
    t.leer(-12.1);
    expect(t.ahora()).toMatchObject({ estado: "lista", coordenada: { lat: -12.1 }, sinLecturaDesde: null });
  });

  it("si nadie había pedido la ubicación, pasar a «preguntar» no cambia nada", () => {
    const t = telefono();
    t.seguidor.permisoAlAbrir("prompt");
    t.seguidor.permisoCambio("prompt");
    expect(t.ahora()).toEqual(UBICACION_INICIAL);
  });

  it("una lectura o un error en camino no deshacen que se haya quitado", () => {
    const t = telefono();
    t.seguidor.permisoAlAbrir("granted");
    t.leer();
    t.seguidor.comprobar();
    t.seguidor.permisoCambio("denied");
    t.sueltas[0]!.bien(t.lectura(-13));
    t.sueltas[0]!.mal(t.error(3));
    expect(t.ahora()).toMatchObject({ estado: "denegada", sinLecturaDesde: 0 });
    expect(t.ahora().coordenada?.lat).toBe(-12);
  });
});

describe("la lectura suelta", () => {
  it("es nueva de verdad: no acepta una guardada", () => {
    const t = telefono();
    t.seguidor.permisoAlAbrir("granted");
    t.seguidor.comprobar();
    expect(t.sueltas[0]!.opciones?.maximumAge).toBe(0);
  });

  it("nunca abre la ventana del permiso", () => {
    const t = telefono();
    t.seguidor.comprobar();
    t.seguidor.permisoAlAbrir("prompt");
    t.seguidor.comprobar();
    // La persona tocó el botón y la ventana sigue abierta.
    t.seguidor.seguir();
    t.seguidor.comprobar();
    expect(t.sueltas).toHaveLength(0);
    // Ya hay lecturas: el permiso vale aunque el navegador siga diciendo «preguntar».
    t.leer();
    t.seguidor.comprobar();
    expect(t.sueltas).toHaveLength(1);
    t.seguidor.permisoCambio("prompt");
    t.seguidor.comprobar();
    expect(t.sueltas).toHaveLength(1);
  });
});

describe("fallos del GPS", () => {
  it("el plazo cuenta desde el primer fallo, y una lectura lo borra", () => {
    const t = telefono();
    t.seguidor.permisoAlAbrir("granted");
    t.leer();
    t.fallar();
    vi.advanceTimersByTime(GRACIA_SIN_GPS_MS - 1);
    t.fallar();
    expect(t.ahora().sinLecturaDesde).toBe(AHORA);
    expect(t.vigente()).toBe(true);
    vi.advanceTimersByTime(1);
    expect(t.vigente()).toBe(false);

    t.leer(-12.2);
    expect(t.ahora()).toMatchObject({ estado: "lista", sinLecturaDesde: null });
    expect(t.vigente()).toBe(true);
  });

  it("pedirla otra vez después de un fallo vuelve a buscar, con una sola vigilancia (V2-096)", () => {
    const t = telefono();
    t.seguidor.seguir();
    t.fallar();
    expect(t.ahora().estado).toBe("error");
    t.seguidor.seguir();
    expect(t.ahora().estado).toBe("buscando");
    expect(t.vigilancias.size).toBe(1);
    t.leer();
    expect(t.ahora()).toMatchObject({ estado: "lista", sinLecturaDesde: null });
    t.seguidor.seguir();
    expect(t.vigilancias.size).toBe(1);
  });

  it("sin GPS en el navegador lo dice", () => {
    let u = UBICACION_INICIAL;
    crearSeguidorDeUbicacion({ gps: () => null, alCambiar: (x) => (u = x) }).seguir();
    expect(u.estado).toBe("no_soportada");
  });
});
