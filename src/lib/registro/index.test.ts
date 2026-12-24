import { afterEach, describe, expect, it, vi } from "vitest";
// La primera carga, lenta en frío, va aquí y no dentro del límite de tiempo de una prueba.
import "./index";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

async function cargar(modo?: string) {
  vi.resetModules();
  if (modo === undefined) vi.stubEnv("NEXT_PUBLIC_REGISTRO_MODO", "");
  else vi.stubEnv("NEXT_PUBLIC_REGISTRO_MODO", modo);
  return import("./index");
}

describe("obtenerAdaptadorDeRegistro", () => {
  it("sin configurar, usa el registro simulado", async () => {
    const { obtenerAdaptadorDeRegistro } = await cargar();
    const adaptador = obtenerAdaptadorDeRegistro();
    expect(adaptador.id).toBe("simulado");
    expect(adaptador.simulado).toBe(true);
  });

  it("un valor que no entiende tambien deja el simulado", async () => {
    const { obtenerAdaptadorDeRegistro } = await cargar("blockchain");
    expect(obtenerAdaptadorDeRegistro().id).toBe("simulado");
  });

  it("con modo api usa el backend", async () => {
    const { obtenerAdaptadorDeRegistro } = await cargar("api");
    const adaptador = obtenerAdaptadorDeRegistro();
    expect(adaptador.id).toBe("api");
    expect(adaptador.simulado).toBe(false);
  });

  it("devuelve siempre la misma instancia", async () => {
    const { obtenerAdaptadorDeRegistro } = await cargar();
    expect(obtenerAdaptadorDeRegistro()).toBe(obtenerAdaptadorDeRegistro());
  });
});
