import { describe, expect, it, vi } from "vitest";
import { crearCargador } from "./carga-diferida";

describe("crearCargador", () => {
  it("un fallo no se recuerda: el siguiente intento vuelve a pedirlo", async () => {
    const importar = vi
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce(new Error("ChunkLoadError"))
      .mockResolvedValue("hoja");
    const cargador = crearCargador(importar);
    await expect(cargador.cargar()).rejects.toThrow("ChunkLoadError");
    expect(cargador.actual()).toBeNull();
    await expect(cargador.cargar()).resolves.toBe("hoja");
    expect(cargador.actual()).toBe("hoja");
  });

  it("lo que ya bajó, o está bajando, no se pide dos veces", async () => {
    const importar = vi.fn(() => Promise.resolve("hoja"));
    const cargador = crearCargador(importar);
    await Promise.all([cargador.cargar(), cargador.cargar()]);
    await cargador.cargar();
    expect(importar).toHaveBeenCalledOnce();
  });
});
