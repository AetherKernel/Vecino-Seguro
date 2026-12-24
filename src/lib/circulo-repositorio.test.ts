import { afterEach, describe, expect, it, vi } from "vitest";
import { cargarOtorgamientos, guardarOtorgamientos } from "./circulo-repositorio";
import type { OtorgamientoCirculo } from "./circulo-vinculos";

const otorgamiento = (vinculoId: string, clave: string): OtorgamientoCirculo => ({
  vinculoId,
  clave,
  aliasObservador: "vecina-3311",
  otorgadoEn: 1,
  expiraEn: null,
  revocadoEn: null,
});

describe("permisos del Círculo guardados en el teléfono", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("descarta el que tiene una clave de otro largo: nunca compartió nada", () => {
    const guardado = new Map<string, string>();
    vi.stubGlobal("window", {
      localStorage: {
        getItem: (k: string) => guardado.get(k) ?? null,
        setItem: (k: string, v: string) => void guardado.set(k, v),
      },
    });
    const bueno = otorgamiento("bueno", "MTIzNDU2Nzg5MDEyMzQ1Ng");
    guardarOtorgamientos([bueno, otorgamiento("malo", "Y29ydGE")]);
    expect(cargarOtorgamientos()).toEqual([bueno]);
  });
});
