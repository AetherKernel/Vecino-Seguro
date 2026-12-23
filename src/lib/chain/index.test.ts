import { afterEach, describe, expect, it, vi } from "vitest";

/**
 * ADR-114: `main` nunca ancla en la cadena pública, sea cual sea el entorno. Cada caso recarga
 * los módulos desde cero (`CONFIG` se calcula al importar y el adaptador se cachea) con la
 * configuración que antes activaba Arbitrum, y comprueba que el resultado es siempre el
 * adaptador simulado, que no se pide gas y que no se firma ni se escribe en ninguna red.
 */

const DIRECCION_VALIDA = "0x1111111111111111111111111111111111111111";

async function cargar() {
  vi.resetModules();
  const config = await import("../config");
  const mod = await import("./index");
  return { config, adaptador: mod.obtenerAdaptadorDeCadena() };
}

describe("modo de cadena forzado a simulado (ADR-114)", { timeout: 30_000 }, () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("sin variables de entorno, usa el adaptador simulado", async () => {
    vi.stubEnv("NEXT_PUBLIC_CHAIN_MODE", "");
    vi.stubEnv("NEXT_PUBLIC_REPORT_REGISTRY_ADDRESS", "");
    const { config, adaptador } = await cargar();
    expect(config.CONFIG.modoCadena).toBe("simulado");
    expect(adaptador.id).toBe("simulado");
    expect(adaptador.simulado).toBe(true);
  });

  it("con CHAIN_MODE=arbitrum y direcciones válidas sigue en simulado y no avisa de nada", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.stubEnv("NEXT_PUBLIC_CHAIN_MODE", "arbitrum");
    vi.stubEnv("NEXT_PUBLIC_CHAIN_ID", "421614");
    vi.stubEnv("NEXT_PUBLIC_REPORT_REGISTRY_ADDRESS", DIRECCION_VALIDA);
    vi.stubEnv("NEXT_PUBLIC_TOKEN_REWARD_ADDRESS", DIRECCION_VALIDA);
    vi.stubEnv("NEXT_PUBLIC_IDENTITY_ESCROW_ADDRESS", DIRECCION_VALIDA);
    vi.stubEnv("NEXT_PUBLIC_PRIVY_APP_ID", "app-de-prueba");

    const { config, adaptador } = await cargar();

    expect(config.CONFIG.modoCadena).toBe("simulado");
    expect(config.integracionCadenaLista()).toBe(false);
    expect(adaptador.id).toBe("simulado");
    expect(adaptador.simulado).toBe(true);
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it("anclar un reporte con la configuración de Arbitrum devuelve un comprobante simulado y no toca la red", async () => {
    const fetchEspia = vi.fn();
    vi.stubGlobal("fetch", fetchEspia);
    vi.stubGlobal("window", { ethereum: { request: vi.fn() } });
    vi.stubEnv("NEXT_PUBLIC_CHAIN_MODE", "arbitrum");
    vi.stubEnv("NEXT_PUBLIC_CHAIN_ID", "421614");
    vi.stubEnv("NEXT_PUBLIC_REPORT_REGISTRY_ADDRESS", DIRECCION_VALIDA);

    const { adaptador } = await cargar();
    const recibo = await adaptador.anclarReporte({
      contentHash: `0x${"ab".repeat(32)}`,
      latE6: -12046400,
      lngE6: -77042800,
      categoriaIndice: 0,
      zonaId: "z-2391_-15409",
      cid: null,
    });

    expect(recibo.simulado).toBe(true);
    expect(fetchEspia).not.toHaveBeenCalled();
    const ethereum = (globalThis as { window: { ethereum: { request: ReturnType<typeof vi.fn> } } }).window.ethereum;
    expect(ethereum.request).not.toHaveBeenCalled();
  });
});
