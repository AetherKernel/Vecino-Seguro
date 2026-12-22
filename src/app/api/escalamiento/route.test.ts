import { afterEach, describe, expect, it, vi } from "vitest";
import { autoridadAvisada } from "@/lib/emergencias";
import { POST } from "./route";

const CUERPO = {
  contentHash: `0x${"a".repeat(64)}`,
  categoria: "actividad_sospechosa",
  destino: "serenazgo",
  coordenada: { lat: -11.95, lng: -77.06 },
  zonaNombre: "Comas",
  cid: null,
};

const pedir = () =>
  POST(
    new Request("http://localhost/api/escalamiento", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(CUERPO),
    }),
  );

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

/** Lo que la pantalla decide a partir de la respuesta (ADR-111). */
describe("POST /api/escalamiento", () => {
  it("sin webhook devuelve un envio simulado que NO cuenta como aviso", async () => {
    vi.stubEnv("ESCALATION_WEBHOOK_URL", "");
    const cuerpo = (await (await pedir()).json()) as { simulado: boolean; aceptado: boolean };

    expect(cuerpo.simulado).toBe(true);
    expect(autoridadAvisada(cuerpo)).toBe(false);
  });

  it("con webhook que acepta devuelve un aviso entregado", async () => {
    vi.stubEnv("ESCALATION_WEBHOOK_URL", "https://municipio.example/avisos");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("ok", { status: 200 })));
    const cuerpo = (await (await pedir()).json()) as { simulado: boolean; aceptado: boolean };

    expect(cuerpo).toMatchObject({ simulado: false, aceptado: true });
    expect(autoridadAvisada(cuerpo)).toBe(true);
  });

  it("con webhook que rechaza o no responde no cuenta como aviso", async () => {
    vi.stubEnv("ESCALATION_WEBHOOK_URL", "https://municipio.example/avisos");
    for (const respuesta of [
      vi.fn().mockResolvedValue(new Response("no", { status: 500 })),
      vi.fn().mockRejectedValue(new Error("sin red")),
    ]) {
      vi.stubGlobal("fetch", respuesta);
      const cuerpo = (await (await pedir()).json()) as { simulado: boolean; aceptado: boolean };
      expect(autoridadAvisada(cuerpo)).toBe(false);
    }
  });
});
