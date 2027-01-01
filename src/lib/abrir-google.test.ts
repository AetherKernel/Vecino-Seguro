import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { ESPERA_SALIDA_MS, pedirSalidaAGoogle, TEXTO_SIN_GOOGLE, type PasosDeSalida } from "./abrir-google";
import { textoDeAccesoFallido } from "./acceso-fallido";

const GOOGLE = "https://accounts.google.com/o/oauth2/v2/auth?x=1";
const contesta = (ok: boolean, cuerpo: unknown) => ({ ok, json: async () => cuerpo });
const sinRed = async () => {
  throw new TypeError("Failed to fetch");
};
const pedir = (pasos: Partial<PasosDeSalida>) =>
  pedirSalidaAGoogle({
    proveedores: async () => contesta(true, { google: {} }),
    csrf: async () => contesta(true, { csrfToken: "x" }),
    iniciar: async () => ({ url: GOOGLE }),
    origen: "https://app.test",
    ...pasos,
  });

describe("pedir la salida a Google", () => {
  it("si todo responde, da la dirección de Google", async () => {
    expect(await pedir({})).toEqual({ url: GOOGLE });
  });

  it("sin conexión no llega a llamar a `signIn`, que cambiaría de página", async () => {
    const iniciar = vi.fn();
    expect(await pedir({ proveedores: sinRed, iniciar })).toEqual({ motivo: "conexion" });
    expect(iniciar).not.toHaveBeenCalled();
  });

  it("el servidor con error, o sin Google entre los proveedores, no se achaca a la conexión", async () => {
    for (const r of [contesta(false, { google: {} }), contesta(true, {}), contesta(true, null)]) {
      const iniciar = vi.fn();
      expect(await pedir({ proveedores: async () => r, iniciar })).toEqual({ motivo: "servidor" });
      expect(iniciar).not.toHaveBeenCalled();
    }
  });

  it("si el pedido que `signIn` hace antes no responde, no se llama a `signIn`; al volver el servidor, sí", async () => {
    const iniciar = vi.fn(async () => ({ url: GOOGLE }));
    expect(await pedir({ csrf: sinRed, iniciar })).toEqual({ motivo: "conexion" });
    expect(await pedir({ csrf: async () => contesta(true, {}), iniciar })).toEqual({ motivo: "servidor" });
    expect(iniciar).not.toHaveBeenCalled();
    expect(await pedir({ iniciar })).toEqual({ url: GOOGLE });
  });

  it("los dos pedidos previos van sin caché y con límite", () => {
    const f = readFileSync("src/components/acceso/useEntrarConGoogle.ts", "utf8");
    for (const ruta of ["providers", "csrf"]) {
      expect(f).toContain(`fetch("/api/auth/${ruta}", { cache: "no-store", signal: conLimite() })`);
    }
  });

  it("una dirección de la propia app es un error de acceso: no se abre", async () => {
    for (const r of [{ url: "https://app.test/?csrf=true" }, { url: null }, {}, undefined]) {
      expect(await pedir({ iniciar: async () => r })).toEqual({ motivo: "servidor" });
    }
  });

  it("si el pedido de salida no contesta, a los 10 s dice que no se pudo abrir (V2-171)", async () => {
    vi.useFakeTimers();
    try {
      let salida: unknown;
      void pedir({ iniciar: () => new Promise(() => {}) }).then((s) => (salida = s));
      await vi.advanceTimersByTimeAsync(9_999);
      expect(salida).toBeUndefined();
      await vi.advanceTimersByTimeAsync(1);
      expect(salida).toEqual({ motivo: "servidor" });
      expect(ESPERA_SALIDA_MS).toBe(10_000);
    } finally {
      vi.useRealTimers();
    }
  });

  it("si falla a mitad de camino, vuelve a mirar para decir la causa", async () => {
    expect(await pedir({ iniciar: sinRed })).toEqual({ motivo: "servidor" });
    const proveedores = vi.fn(sinRed as PasosDeSalida["proveedores"]).mockResolvedValueOnce(contesta(true, { google: {} }));
    expect(await pedir({ proveedores, iniciar: sinRed })).toEqual({ motivo: "conexion" });
  });

  it("no se confunde con lo que se dice al cancelar en Google", () => {
    for (const texto of Object.values(TEXTO_SIN_GOOGLE)) {
      expect(texto).toMatch(/^No pudimos abrir Google\. /);
      expect(texto).not.toContain("cancel");
      for (const codigo of ["OAuthCallbackError", "Configuration"]) expect(textoDeAccesoFallido(codigo)).not.toContain(texto);
    }
  });
});
