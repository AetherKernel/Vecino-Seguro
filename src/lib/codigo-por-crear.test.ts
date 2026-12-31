import { describe, expect, it } from "vitest";
import { CODIGO_POR_CREAR_VALE_MS, anotarCodigo, tomarCodigo } from "./codigo-por-crear";

const AHORA = 1_798_700_000_000;
const DATOS = { nombre: "Rosa (mamá)", telefono: "+51 987 654 321" };

function almacen() {
  const datos = new Map<string, string>();
  return {
    datos,
    abrir: () => ({
      getItem: (k: string) => datos.get(k) ?? null,
      setItem: (k: string, v: string) => void datos.set(k, v),
      removeItem: (k: string) => void datos.delete(k),
    }),
  };
}

describe("los datos de un código cuando la sesión se cerró (V2-168)", () => {
  it("vuelven una sola vez, a la misma cuenta", () => {
    const { datos, abrir } = almacen();
    anotarCodigo(abrir, "0xana", DATOS, AHORA);
    expect(tomarCodigo(abrir, "0xana", AHORA + 1)).toEqual(DATOS);
    expect(datos.size).toBe(0);
    expect(tomarCodigo(abrir, "0xana", AHORA + 2)).toBeNull();
  });

  it("otra cuenta no los ve, y dejan de estar", () => {
    const { datos, abrir } = almacen();
    anotarCodigo(abrir, "0xana", DATOS, AHORA);
    expect(tomarCodigo(abrir, "0xbeto", AHORA)).toBeNull();
    expect(datos.size).toBe(0);
  });

  it("caducan, y no valen con la hora del teléfono hacia atrás", () => {
    for (const ahora of [AHORA + CODIGO_POR_CREAR_VALE_MS + 1, AHORA - 1]) {
      const { abrir } = almacen();
      anotarCodigo(abrir, "0xana", DATOS, AHORA);
      expect(tomarCodigo(abrir, "0xana", ahora)).toBeNull();
    }
  });

  it("con el almacenamiento bloqueado o roto no falla", () => {
    const bloqueado = () => {
      throw new Error("bloqueado");
    };
    expect(() => anotarCodigo(bloqueado, "0xana", DATOS, AHORA)).not.toThrow();
    expect(tomarCodigo(bloqueado, "0xana", AHORA)).toBeNull();
    const { datos, abrir } = almacen();
    anotarCodigo(abrir, "0xana", DATOS, AHORA);
    for (const clave of datos.keys()) datos.set(clave, "{roto");
    expect(tomarCodigo(abrir, "0xana", AHORA)).toBeNull();
  });
});
