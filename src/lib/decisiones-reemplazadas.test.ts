import { describe, expect, it } from "vitest";
import { DECISIONES, DECISIONES_PENDIENTES } from "./arquitectura";

/**
 * Lo que ya no rige no pide que alguien lo confirme (V2-034). El texto de las decisiones antiguas
 * no se reescribe: solo se marca por quién fueron reemplazadas.
 */
describe("decisiones reemplazadas", () => {
  const porId = new Map(DECISIONES.map((d) => [d.id, d]));

  it("las que retiró ADR-104 apuntan a ella y ella sigue vigente", () => {
    const retiradas = ["012", "030", "031", "033", "034", "038", "049", "050", "051"].map((n) =>
      porId.get(`ADR-${n}`),
    );
    for (const d of retiradas) {
      expect(d?.estado, d?.id).toBe("reemplazada");
      expect(d?.reemplazada_por, d?.id).toBe("ADR-104");
    }
    expect(porId.get("ADR-104")?.estado).toBe("aceptada");
  });

  it("`reemplazada_por` solo aparece en reemplazadas y apunta a una decisión que existe y rige", () => {
    for (const d of DECISIONES) {
      if (d.reemplazada_por === undefined) continue;
      expect(d.estado, d.id).toBe("reemplazada");
      const nueva = porId.get(d.reemplazada_por);
      expect(nueva, `${d.id} -> ${d.reemplazada_por}`).toBeDefined();
      expect(nueva?.estado, d.reemplazada_por).not.toBe("reemplazada");
    }
  });

  it("una reemplazada no figura entre las que esperan decisión humana aunque lo pidiera antes", () => {
    // Estas cuatro conservan su nota sobre el «equipo de contratos»: ya no hay nada que confirmar.
    for (const id of ["ADR-012", "ADR-030", "ADR-031", "ADR-033"]) {
      expect(porId.get(id)?.requiere_validacion_humana, id).toBe(true);
      expect(
        DECISIONES_PENDIENTES.some((d) => d.id === id),
        id,
      ).toBe(false);
    }
    expect(DECISIONES_PENDIENTES.every((d) => d.estado !== "reemplazada")).toBe(true);
  });
});
