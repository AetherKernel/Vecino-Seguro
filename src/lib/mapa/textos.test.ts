import { describe, expect, it } from "vitest";
import { textoSinAvisos } from "./textos";

const vacio = {
  hayAvisos: false,
  conCategoria: false,
  conPeriodo: false,
  modoApi: false,
  sinSismos: false,
};

describe("textoSinAvisos", () => {
  it("con backend no dice que los avisos viven en el teléfono ni que la red falta", () => {
    const t = textoSinAvisos({ ...vacio, modoApi: true });
    expect(t).toBe("Todavía no hay avisos de vecinos.");
  });

  it("sin backend lo dice, y solo menciona los sismos si existen (V2-006)", () => {
    expect(textoSinAvisos(vacio)).toContain("en este teléfono y los sismos del IGP");
    const sinSismos = textoSinAvisos({ ...vacio, sinSismos: true });
    expect(sinSismos).toContain("en este teléfono;");
    expect(sinSismos).not.toContain("IGP");
  });

  it("si hay avisos pero el filtro los oculta, habla del filtro", () => {
    const con = { ...vacio, hayAvisos: true };
    expect(textoSinAvisos({ ...con, conPeriodo: true })).toContain("No hay avisos en ese periodo");
    expect(textoSinAvisos({ ...con, conCategoria: true })).toContain("de esta categoría todavía");
    expect(textoSinAvisos({ ...con, conCategoria: true, conPeriodo: true })).toContain(
      "de esta categoría en ese periodo",
    );
  });
});
