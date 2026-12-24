import { describe, expect, it } from "vitest";
import {
  borrarClavesDeLaApp,
  borrarDatosLocales,
  debeCrearIdentidad,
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
