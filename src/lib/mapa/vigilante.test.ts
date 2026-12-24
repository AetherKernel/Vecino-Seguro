import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { motivoDeFallo, vigilarMapa } from "./vigilante";

function preparar() {
  const fallo = vi.fn();
  const listo = vi.fn();
  return { v: vigilarMapa({ fallo, listo }), fallo, listo };
}

function conMapaDibujado() {
  const todo = preparar();
  todo.v.estiloListo(true);
  todo.v.teselaCargada();
  todo.v.dibujado();
  todo.listo.mockClear();
  return todo;
}

describe("vigilarMapa", () => {
  it("con el mapa ya dibujado, perder una tesela no saca ningún aviso", () => {
    const { v, fallo } = conMapaDibujado();
    v.error("Failed to fetch", true);
    v.error("Failed to fetch", true);
    expect(fallo).not.toHaveBeenCalled();
  });

  it("perder algunas teselas en la primera carga tampoco, si llegó alguna", () => {
    const { v, fallo, listo } = preparar();
    v.estiloListo(true);
    v.error("Failed to fetch", true);
    v.teselaCargada();
    v.dibujado();
    expect(fallo).not.toHaveBeenCalled();
    expect(listo).toHaveBeenCalledOnce();
  });

  it("si no llegó ninguna tesela lo dice, y el aviso se quita cuando llega la primera", () => {
    const { v, fallo, listo } = preparar();
    v.estiloListo(true);
    v.error("Failed to fetch", true);
    v.dibujado();
    expect(fallo).toHaveBeenCalledExactlyOnceWith("teselas");
    expect(listo).not.toHaveBeenCalled();
    v.teselaCargada();
    expect(listo).toHaveBeenCalledOnce();
  });

  it("si falla el estilo antes de dibujar, avisa una sola vez", () => {
    const { v, fallo } = preparar();
    v.error("estilo", false);
    v.error("estilo", false);
    expect(fallo).toHaveBeenCalledExactlyOnceWith("estilo");
  });

  it("si tarda demasiado avisa, y si llega tarde quita el aviso (V2-020)", () => {
    const { v, fallo, listo } = preparar();
    v.tiempoAgotado();
    expect(fallo).toHaveBeenCalledExactlyOnceWith("tiempo");
    v.estiloListo(true);
    v.teselaCargada();
    v.dibujado();
    expect(listo).toHaveBeenCalled();
    v.tiempoAgotado();
    expect(fallo).toHaveBeenCalledOnce();
  });

  it("si falla un cambio de estilo lo dice; con el estilo puesto, un error suelto no cuenta", () => {
    const { v, fallo, listo } = conMapaDibujado();
    v.error("una fuente", false);
    expect(fallo).not.toHaveBeenCalled();
    v.estiloListo(false);
    v.error("estilo", false);
    expect(fallo).toHaveBeenCalledExactlyOnceWith("estilo");
    v.estiloListo(true);
    expect(listo).toHaveBeenCalledOnce();
  });
});

describe("motivoDeFallo", () => {
  it("si MapLibre no pudo crear su contexto gráfico, pide el mapa ligero", () => {
    const error = new Error("Failed to initialize WebGL");
    error.name = "GPUInitializationError";
    expect(motivoDeFallo(error)).toBe("webgl");
    expect(motivoDeFallo(new Error("Failed to fetch"))).toBe("Failed to fetch");
    expect(motivoDeFallo("otra cosa")).toBe("carga");
  });

  it("MapLibre sigue usando ese nombre de error", () => {
    const fuente = readFileSync(
      join(process.cwd(), "node_modules/maplibre-gl/dist/maplibre-gl.d.ts"),
      "utf8",
    );
    expect(fuente).toContain("GPUInitializationError");
  });
});
