import { describe, expect, it } from "vitest";
import { anotarVibrado, CLAVE_SISMOS_ALARMADOS, olvidarVibradosViejos, yaVibro } from "./sismos-alarmados";
import { POLITICA_ALERTA } from "./sismos-oficiales";

const MAX = POLITICA_ALERTA.antiguedadMaximaMs;
const T = 1_800_000_000_000;

function almacen(inicial?: string) {
  const datos = new Map<string, string>(inicial === undefined ? [] : [[CLAVE_SISMOS_ALARMADOS, inicial]]);
  const a = {
    getItem: (k: string) => datos.get(k) ?? null,
    setItem: (k: string, v: string) => void datos.set(k, v),
    removeItem: (k: string) => void datos.delete(k),
  };
  return { datos, abrir: () => a };
}

describe("los sismos por los que ya vibró (VS-85, ADR-177)", () => {
  it("recuerda cada uno mientras pueda volver a sonar, y no más", () => {
    const a = almacen();
    anotarVibrado(a.abrir, "a", T, T);
    anotarVibrado(a.abrir, "b", T + 60_000, T + 60_000);
    expect(yaVibro(a.abrir, "a", T + MAX)).toBe(true);
    expect(yaVibro(a.abrir, "a", T + MAX + 1)).toBe(false);
    expect(yaVibro(a.abrir, "b", T + MAX + 1)).toBe(true);
    expect(yaVibro(a.abrir, "c", T)).toBe(false);
  });

  it("guarda solo el id y la hora del sismo, y quita los viejos hasta dejar nada", () => {
    const a = almacen();
    anotarVibrado(a.abrir, "a", T, T + 5_000);
    anotarVibrado(a.abrir, "b", T + 60_000, T + 65_000);
    expect(JSON.parse(a.datos.get(CLAVE_SISMOS_ALARMADOS) ?? "")).toEqual({ a: T, b: T + 60_000 });
    olvidarVibradosViejos(a.abrir, T + MAX + 1);
    expect(JSON.parse(a.datos.get(CLAVE_SISMOS_ALARMADOS) ?? "")).toEqual({ b: T + 60_000 });
    olvidarVibradosViejos(a.abrir, T + MAX + 60_001);
    expect(a.datos.size).toBe(0);
  });

  it("lo ilegible o de otro formato no cuenta, y se quita", () => {
    for (const guardado of ["no es JSON", "null", '["a"]', '{"a":"ayer"}']) {
      const a = almacen(guardado);
      expect(yaVibro(a.abrir, "a", T), guardado).toBe(false);
      olvidarVibradosViejos(a.abrir, T);
      expect(a.datos.size, guardado).toBe(0);
    }
  });

  it("con el almacenamiento bloqueado nada se rompe", () => {
    const bloqueado = () => {
      throw new Error("bloqueado");
    };
    expect(yaVibro(bloqueado, "a", T)).toBe(false);
    expect(() => anotarVibrado(bloqueado, "a", T, T)).not.toThrow();
    expect(() => olvidarVibradosViejos(bloqueado, T)).not.toThrow();
  });
});
