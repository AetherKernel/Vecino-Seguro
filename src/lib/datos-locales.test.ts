import { describe, expect, it } from "vitest";
import {
  borrarClavesDeLaApp,
  borrarDatosLocales,
  debeCrearIdentidad,
  hayDatosLocales,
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
  it("sabe si hay algo de la app guardado, y calla si el navegador no deja mirar (V2-030)", () => {
    expect(hayDatosLocales([almacenDe({}), almacenDe({ "otra-app:tema": "oscuro" })])).toBe(false);
    expect(hayDatosLocales([almacenDe({}), almacenDe({ "vecino-seguro:identidad:v1": "{}" })])).toBe(
      true,
    );
    const bloqueado: AlmacenBorrable = {
      get length(): number {
        throw new Error("SecurityError");
      },
      key: () => null,
      removeItem: () => undefined,
    };
    expect(hayDatosLocales([bloqueado])).toBeNull();
  });

  it("las listas vacías que la app escribe al abrirse no cuentan como datos (V2-030)", () => {
    const conGetItem = (inicial: Record<string, string>) => {
      const base = almacenDe(inicial);
      return Object.assign(base, { getItem: (c: string) => inicial[c] ?? null });
    };
    const vacio = conGetItem({ "vecino-seguro:reportes:v1": "[]", "vecino-seguro:circulo:v1": "[]" });
    expect(hayDatosLocales([vacio])).toBe(false);
    const conReporte = conGetItem({ "vecino-seguro:reportes:v1": '[{"id":"r1"}]' });
    expect(hayDatosLocales([conReporte])).toBe(true);
    // Sin poder leer el valor, se prefiere ofrecer el botón.
    expect(hayDatosLocales([almacenDe({ "vecino-seguro:reportes:v1": "[]" })])).toBe(true);
  });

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
