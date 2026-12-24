import { describe, expect, it } from "vitest";
import { estadoDeCompartir } from "./circulo-compartir";

describe("estado de compartir la ubicación (V1-009)", () => {
  it("solo dice «compartiendo» si ya salió una posición", () => {
    expect(estadoDeCompartir("lista", true)).toBe("compartiendo");
    expect(estadoDeCompartir("lista", false)).toBe("esperando_permiso");
  });

  it("sin permiso todavía, está esperando", () => {
    expect(estadoDeCompartir("inactiva", false)).toBe("esperando_permiso");
    expect(estadoDeCompartir("buscando", false)).toBe("esperando_permiso");
  });

  it("con la ubicación bloqueada lo dice, aunque haya una posición vieja no", () => {
    expect(estadoDeCompartir("denegada", false)).toBe("bloqueada");
  });

  it("sin GPS o con error, no está disponible", () => {
    expect(estadoDeCompartir("no_soportada", false)).toBe("no_disponible");
    expect(estadoDeCompartir("error", false)).toBe("no_disponible");
  });

  it("una posición conocida manda sobre un error posterior", () => {
    expect(estadoDeCompartir("error", true)).toBe("compartiendo");
  });
});
