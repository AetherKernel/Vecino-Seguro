import { describe, expect, it } from "vitest";
import { anotarSalida, olvidarSalida, SALIDA_VALE_MS, vueltaTrasFallo } from "./salida-a-google";

const T = 1_800_000_000_000;
const almacen = (guardado?: string) => {
  const datos = new Map<string, string>(guardado === undefined ? [] : [["vecino-seguro:aviso-antes-de-google", guardado]]);
  const s = {
    getItem: (k: string) => datos.get(k) ?? null,
    setItem: (k: string, v: string) => void datos.set(k, v),
    removeItem: (k: string) => void datos.delete(k),
  };
  return { datos, abrir: () => s };
};

describe("cancelar en Google vuelve al aviso (ADR-168)", () => {
  it("lleva al aviso del que se salió, una sola vez", () => {
    const a = almacen();
    anotarSalida(a.abrir, "aviso-1", T);
    expect(vueltaTrasFallo(a.abrir, true, T + 60_000)).toBe("/mapa?aviso=aviso-1");
    expect(a.datos.size).toBe(0);
    expect(vueltaTrasFallo(a.abrir, true, T + 60_000)).toBeNull();
  });

  it("si el login salió bien, o se volvió con «Atrás», se borra sin llevar a nadie", () => {
    const a = almacen();
    anotarSalida(a.abrir, "aviso-1", T);
    expect(vueltaTrasFallo(a.abrir, false, T + 1000)).toBeNull();
    expect(a.datos.size).toBe(0);
  });

  it("quien sale después desde otro botón y cancela no va al aviso de antes (V2-154)", () => {
    const a = almacen();
    anotarSalida(a.abrir, "aviso-1", T);
    olvidarSalida(a.abrir);
    expect(vueltaTrasFallo(a.abrir, true, T + 1000)).toBeNull();
  });

  it("caduca, y una hora que todavía no llega tampoco vale", () => {
    for (const [ahora, vale] of [[T + SALIDA_VALE_MS, true], [T + SALIDA_VALE_MS + 1, false], [T - 1, false]] as const) {
      const a = almacen();
      anotarSalida(a.abrir, "aviso-1", T);
      expect(vueltaTrasFallo(a.abrir, true, ahora) !== null, String(ahora - T)).toBe(vale);
      expect(a.datos.size).toBe(0);
    }
  });

  it("pase lo que pase, el destino es el Mapa de esta app", () => {
    for (const id of ["https://otro.example/x", "//otro.example", "a&aviso=b#c", "../cuenta"]) {
      const a = almacen();
      anotarSalida(a.abrir, id, T);
      const url = new URL(vueltaTrasFallo(a.abrir, true, T) ?? "", "https://vecino.example");
      expect(url.origin + url.pathname).toBe("https://vecino.example/mapa");
      expect([...url.searchParams]).toEqual([["aviso", id]]);
    }
  });

  it("lo que no es una salida válida se ignora y se borra", () => {
    const malos = ["", "x", "null", "[]", '"aviso-1"', `{"id":1,"en":${T}}`, '{"id":"aviso-1"}', `{"id":"  ","en":${T}}`];
    for (const malo of [...malos, JSON.stringify({ id: "a".repeat(81), en: T })]) {
      const a = almacen(malo);
      expect(vueltaTrasFallo(a.abrir, true, T), malo).toBeNull();
      expect(a.datos.size, malo).toBe(0);
    }
  });

  it("con el almacenamiento bloqueado no se rompe el acceso", () => {
    const bloqueado = () => {
      throw new Error("SecurityError");
    };
    expect(() => anotarSalida(bloqueado, "aviso-1", T)).not.toThrow();
    expect(() => olvidarSalida(bloqueado)).not.toThrow();
    expect(vueltaTrasFallo(bloqueado, true, T)).toBeNull();
  });
});
