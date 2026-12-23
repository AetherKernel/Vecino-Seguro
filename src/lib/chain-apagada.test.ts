import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

// La ruta importa la sesión de next-auth, que no carga fuera de Next: no es lo que se prueba.
vi.mock("@/auth", () => ({ auth: vi.fn() }));
vi.mock("@/lib/auth/config", () => ({ googleConfigurado: () => false }));

const leer = (ruta: string) => readFileSync(ruta, "utf8");

describe("la cadena pública está apagada en main (ADR-114)", () => {
  it("las pantallas que antes mostraban datos de la cadena no los muestran", () => {
    for (const ruta of [
      "src/components/reportar/FlujoReporte.tsx",
      "src/components/reportes/HojaDetalle.tsx",
    ]) {
      const fuente = leer(ruta);
      expect(fuente, ruta).not.toMatch(/Prueba en cadena|Costo del anclaje|Evidencia IPFS|Hash del reporte/);
    }
  });

  it("Privy no se monta y el grifo de gas se niega aunque haya App ID y modo arbitrum", async () => {
    expect(leer("src/components/proveedores/ProveedorPrivy.tsx")).toMatch(
      /!appId \|\| CONFIG\.modoCadena !== "arbitrum"/,
    );

    vi.resetModules();
    vi.stubEnv("NEXT_PUBLIC_CHAIN_MODE", "arbitrum");
    vi.stubEnv("NEXT_PUBLIC_PRIVY_APP_ID", "app-de-prueba");
    vi.stubEnv("GAS_DRIP_PRIVATE_KEY", `0x${"11".repeat(32)}`);
    const { POST } = await import("@/app/api/gas/route");
    const respuesta = await POST(
      new Request("http://localhost/api/gas", {
        method: "POST",
        body: JSON.stringify({ direccion: "0x1111111111111111111111111111111111111111" }),
      }) as never,
    );
    expect(respuesta.status).toBe(410);
    vi.unstubAllEnvs();
  });
});

describe("main no envía avisos a ninguna autoridad (ADR-116)", () => {
  it("ninguna pantalla ni proveedor llama a /api/escalamiento ni ofrece los botones", async () => {
    const { readdirSync, statSync } = await import("node:fs");
    const archivos: string[] = [];
    const recorrer = (dir: string) => {
      for (const nombre of readdirSync(dir)) {
        const ruta = `${dir}/${nombre}`;
        if (statSync(ruta).isDirectory()) recorrer(ruta);
        else if (/\.(ts|tsx)$/.test(nombre) && !/\.test\.tsx?$/.test(nombre)) archivos.push(ruta);
      }
    };
    recorrer("src/components");
    recorrer("src/lib");
    for (const ruta of archivos) {
      const fuente = leer(ruta);
      expect(fuente, ruta).not.toContain("/api/escalamiento");
      expect(fuente, ruta).not.toMatch(/\bescalar\(|manejarEscalar|Aviso a la autoridad \(en prepar/);
    }
  });
});
