import { afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "./route";

const CUERPO = {
  contentHash: `0x${"a".repeat(64)}`,
  categoria: "actividad_sospechosa",
  destino: "serenazgo",
  coordenada: { lat: -11.95, lng: -77.06 },
  zonaNombre: "Comas",
  cid: null,
};

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

/** ADR-116: main no envía avisos a ninguna autoridad; la ruta se niega siempre. */
describe("POST /api/escalamiento", () => {
  it("responde 410 y no reenvía nada aunque haya un webhook configurado", async () => {
    vi.stubEnv("ESCALATION_WEBHOOK_URL", "https://municipio.example/avisos");
    const fetchEspia = vi.fn().mockResolvedValue(new Response("ok", { status: 200 }));
    vi.stubGlobal("fetch", fetchEspia);

    const respuesta = await POST(
      new Request("http://localhost/api/escalamiento", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(CUERPO),
      }),
    );

    expect(respuesta.status).toBe(410);
    expect(fetchEspia).not.toHaveBeenCalled();
  });
});
