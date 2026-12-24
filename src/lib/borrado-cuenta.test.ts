import { describe, expect, it } from "vitest";
import { terminarBorrado } from "./borrado-cuenta";

function pasos(cerrarSesion: (() => Promise<unknown>) | null) {
  const orden: string[] = [];
  return {
    orden,
    pasos: {
      vaciarCirculo: () => void orden.push("circulo"),
      borrarLocales: () => void orden.push("locales"),
      cerrarSesion: cerrarSesion
        ? () => {
            orden.push("sesion");
            return cerrarSesion();
          }
        : null,
      irAListo: () => void orden.push("listo"),
    },
  };
}

describe("terminarBorrado", () => {
  it("vacía el Círculo en memoria antes de borrar, y borra antes de tocar la red", async () => {
    const { orden, pasos: p } = pasos(() => Promise.resolve());
    expect(await terminarBorrado(p)).toBe("listo");
    expect(orden).toEqual(["circulo", "locales", "sesion"]);
  });

  it("sin sesión borra y va a la pantalla final", async () => {
    const { orden, pasos: p } = pasos(null);
    expect(await terminarBorrado(p)).toBe("listo");
    expect(orden).toEqual(["circulo", "locales", "listo"]);
  });

  it("si no se puede cerrar la sesión lo dice en vez de quedarse en «Borrando…»", async () => {
    const { orden, pasos: p } = pasos(() => Promise.reject(new TypeError("Failed to fetch")));
    expect(await terminarBorrado(p)).toBe("sesion_abierta");
    expect(orden).toEqual(["circulo", "locales", "sesion"]);
  });
});
