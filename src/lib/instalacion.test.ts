import { describe, expect, it } from "vitest";
import {
  debeInvitar,
  descartar,
  ESTADO_INICIAL,
  leerEstado,
  plataformaDe,
} from "./instalacion";

const AHORA = Date.UTC(2026, 11, 21);

describe("invitación a instalar", () => {
  it("nunca en la primera visita ni si ya está instalada", () => {
    expect(debeInvitar({ visitas: 1, descartadoHasta: null }, AHORA, false)).toBe(false);
    expect(debeInvitar({ visitas: 5, descartadoHasta: null }, AHORA, true)).toBe(false);
    expect(debeInvitar({ visitas: 2, descartadoHasta: null }, AHORA, false)).toBe(true);
  });

  it("«Ahora no» calla 30 días", () => {
    const estado = descartar({ visitas: 3, descartadoHasta: null }, AHORA);
    expect(debeInvitar(estado, AHORA + 29 * 86_400_000, false)).toBe(false);
    expect(debeInvitar(estado, AHORA + 30 * 86_400_000, false)).toBe(true);
  });

  it("distingue Android, iPhone y escritorio", () => {
    expect(plataformaDe("Mozilla/5.0 (Linux; Android 14) Chrome/130", true)).toBe("android");
    expect(plataformaDe("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)", true)).toBe("ios");
    expect(plataformaDe("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", true)).toBe("ios");
    expect(plataformaDe("Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130", false)).toBe(
      "escritorio",
    );
  });

  it("un valor guardado dañado vuelve al estado inicial", () => {
    expect(leerEstado("{no es json")).toEqual(ESTADO_INICIAL);
    expect(leerEstado(null)).toEqual(ESTADO_INICIAL);
    expect(leerEstado('{"visitas":"muchas"}')).toEqual(ESTADO_INICIAL);
  });
});
