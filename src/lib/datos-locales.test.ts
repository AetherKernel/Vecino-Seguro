import { afterEach, describe, expect, it, vi } from "vitest";
import {
  borrarClavesDeLaApp,
  borrarDatosLocales,
  debeCrearIdentidad,
  hayDatosLocales,
  sinNadaQueBorrar,
  type AlmacenBorrable,
} from "./datos-locales";

function almacenDe(inicial: Record<string, string>): AlmacenBorrable & { claves: () => string[] } {
  const datos = new Map(Object.entries(inicial));
  return {
    get length() {
      return datos.size;
    },
    key: (i) => [...datos.keys()][i] ?? null,
    removeItem: (clave) => void datos.delete(clave),
    claves: () => [...datos.keys()],
  };
}

describe("datos locales", () => {
  it("borra solo las claves de la app y deja las de otros sitios", () => {
    const almacen = almacenDe({
      "vecino-seguro:reportes:v1": "[]",
      "vecino-seguro:circulo:v1": "[]",
      "vecino-seguro:identidad:v1:0xabc": "{}",
      "otra-app:tema": "oscuro",
    });
    expect(borrarClavesDeLaApp(almacen)).toBe(3);
    expect(almacen.claves()).toEqual(["otra-app:tema"]);
  });

  it("limpia local y sesión, y avisa si el navegador no deja tocar el almacén", () => {
    const local = almacenDe({ "vecino-seguro:reportes:v1": "[]" });
    const sesion = almacenDe({ "vecino-seguro:invitacion-pendiente": "#v=1" });
    expect(borrarDatosLocales([local, sesion])).toBe(true);
    expect(local.claves()).toEqual([]);
    expect(sesion.claves()).toEqual([]);

    const bloqueado: AlmacenBorrable = {
      get length(): number {
        throw new Error("SecurityError");
      },
      key: () => null,
      removeItem: () => undefined,
    };
    expect(borrarDatosLocales([bloqueado])).toBe(false);
  });
});

describe("con el almacenamiento bloqueado por el navegador", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("ni mirar ni borrar lanzan: la pantalla de borrado no se cae y puede decirlo", () => {
    vi.stubGlobal("window", {
      get localStorage(): Storage {
        throw new DOMException("The operation is insecure.", "SecurityError");
      },
    });
    expect(hayDatosLocales()).toBeNull();
    expect(borrarDatosLocales()).toBe(false);
  });
});

describe("¿hay algo que borrar? (V2-030)", () => {
  const conGetItem = (inicial: Record<string, string>) =>
    Object.assign(almacenDe(inicial), { getItem: (c: string) => inicial[c] ?? null });

  it("sin claves de la app no hay nada; con una, sí", () => {
    expect(hayDatosLocales([almacenDe({}), almacenDe({ "otra-app:tema": "oscuro" })])).toBe(false);
    expect(hayDatosLocales([conGetItem({ "vecino-seguro:identidad:v1": '{"a":1}' })])).toBe(true);
  });

  it("las listas vacías que la app escribe al abrirse no cuentan", () => {
    const vacio = conGetItem({ "vecino-seguro:reportes:v1": "[]", "vecino-seguro:circulo:v1": "[]" });
    expect(hayDatosLocales([vacio])).toBe(false);
    expect(hayDatosLocales([conGetItem({ "vecino-seguro:reportes:v1": '[{"id":"r1"}]' })])).toBe(true);
  });

  it("si el navegador no deja mirar, no afirma nada; si no puede leer el valor, prefiere ofrecer el botón", () => {
    const bloqueado = {
      get length(): number {
        throw new Error("SecurityError");
      },
      key: () => null,
    };
    expect(hayDatosLocales([bloqueado])).toBeNull();
    expect(hayDatosLocales([almacenDe({ "vecino-seguro:reportes:v1": "[]" })])).toBe(true);
  });
});

describe("cuándo se puede decir «no hay nada que borrar» (V2-030)", () => {
  const base = { hayDatos: false, conSesion: false, hayIdentidad: false };

  it("solo sin sesión, sin identidad y con el almacén vacío", () => {
    expect(sinNadaQueBorrar(base)).toBe(true);
  });

  it("nunca con identidad, sesión o datos, ni si el navegador no deja mirar", () => {
    expect(sinNadaQueBorrar({ ...base, hayIdentidad: true })).toBe(false);
    expect(sinNadaQueBorrar({ ...base, conSesion: true })).toBe(false);
    expect(sinNadaQueBorrar({ ...base, hayDatos: true })).toBe(false);
    expect(sinNadaQueBorrar({ ...base, hayDatos: null })).toBe(false);
  });
});

describe("identidad tras borrar los datos (V1-025)", () => {
  it("no se crea mientras está abierta la pantalla de borrar", () => {
    expect(debeCrearIdentidad("/borrar-cuenta", null)).toBe(false);
  });

  it("se crea en cualquier otra pantalla", () => {
    expect(debeCrearIdentidad("/", null)).toBe(true);
    expect(debeCrearIdentidad("/mapa", null)).toBe(true);
    expect(debeCrearIdentidad(null, null)).toBe(true);
  });

  it("con cuenta se deriva siempre de ella", () => {
    expect(debeCrearIdentidad("/borrar-cuenta", "u-1")).toBe(true);
  });
});
