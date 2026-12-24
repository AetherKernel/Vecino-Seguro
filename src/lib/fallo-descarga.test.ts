import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { esFalloDeDescarga, recargarSiHayRed } from "./fallo-descarga";

describe("una pantalla que no se pudo descargar (V2-045)", () => {
  it("reconoce el fallo de descarga de cada navegador y no lo confunde con otros", () => {
    const deWebpack = new Error("algo");
    deWebpack.name = "ChunkLoadError";
    expect(esFalloDeDescarga(deWebpack)).toBe(true);
    expect(esFalloDeDescarga(new Error("Loading chunk 123 failed.\n(error: /_next/x.js)"))).toBe(true);
    expect(esFalloDeDescarga(new Error("Loading CSS chunk 9 failed."))).toBe(true);
    expect(esFalloDeDescarga(new TypeError("Importing a module script failed."))).toBe(true);
    expect(esFalloDeDescarga(new TypeError("Cannot read properties of undefined"))).toBe(false);
    expect(esFalloDeDescarga("ChunkLoadError")).toBe(false);
  });

  it("sin red no recarga; con la red de vuelta, sí", async () => {
    const recargar = vi.fn();
    await expect(recargarSiHayRed(() => Promise.reject(new TypeError("Failed to fetch")), recargar)).resolves.toBe(
      "sin_red",
    );
    expect(recargar).not.toHaveBeenCalled();
    await expect(recargarSiHayRed(() => Promise.resolve(), recargar)).resolves.toBe("recargando");
    expect(recargar).toHaveBeenCalledOnce();
  });

  it("la pantalla de error recarga en vez de repetir el fallo guardado", () => {
    const pantalla = readFileSync(new URL("../app/error.tsx", import.meta.url), "utf8");
    expect(pantalla).toContain("esFalloDeDescarga(error)");
    expect(pantalla).toContain("window.location.reload()");
    expect(pantalla).toContain('cache: "no-store"');
  });
});
