import { describe, expect, it } from "vitest";
import {
  claveDePrimerEnvio,
  estadoDeCompartir,
  pendientesDePrimerEnvio,
} from "./circulo-compartir";
import type { OtorgamientoCirculo } from "./circulo-vinculos";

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

describe("primera posición sin esperar al latido", () => {
  const AHORA = 1_000_000;
  const otorgamiento = (
    vinculoId: string,
    datos: Partial<OtorgamientoCirculo> = {},
  ): OtorgamientoCirculo => ({
    vinculoId,
    clave: "clave",
    aliasObservador: "vecina-1",
    otorgadoEn: AHORA - 1000,
    expiraEn: null,
    revocadoEn: null,
    ...datos,
  });
  const ids = (lista: OtorgamientoCirculo[]) => lista.map((o) => o.vinculoId);

  it("sin GPS no sale nada; en cuanto hay, sale a todos los activos", () => {
    const lista = [otorgamiento("a"), otorgamiento("b")];
    expect(pendientesDePrimerEnvio(lista, new Set(), false, AHORA)).toEqual([]);
    expect(ids(pendientesDePrimerEnvio(lista, new Set(), true, AHORA))).toEqual(["a", "b"]);
  });

  it("no repite a quien ya la recibió: solo sale para la persona recién aceptada", () => {
    const a = otorgamiento("a");
    const enviados = new Set([claveDePrimerEnvio(a)]);
    expect(pendientesDePrimerEnvio([a], enviados, true, AHORA)).toEqual([]);
    expect(ids(pendientesDePrimerEnvio([otorgamiento("b"), a], enviados, true, AHORA))).toEqual([
      "b",
    ]);
  });

  it("nunca sale para un permiso cortado o vencido", () => {
    const lista = [
      otorgamiento("cortado", { revocadoEn: AHORA - 1 }),
      otorgamiento("vencido", { expiraEn: AHORA }),
    ];
    expect(pendientesDePrimerEnvio(lista, new Set(), true, AHORA)).toEqual([]);
  });

  it("volver a aceptar el mismo vínculo la envía otra vez", () => {
    const antes = otorgamiento("a", { expiraEn: AHORA - 1 });
    const enviados = new Set([claveDePrimerEnvio(antes)]);
    const renovado = otorgamiento("a", { otorgadoEn: AHORA });
    expect(ids(pendientesDePrimerEnvio([renovado], enviados, true, AHORA))).toEqual(["a"]);
  });
});
