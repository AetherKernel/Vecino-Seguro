import { describe, expect, it } from "vitest";
import { textoFalloMapa, textoSinAvisos } from "./textos";

const vacio = {
  hayAvisos: false,
  conCategoria: false,
  conPeriodo: false,
  modoApi: false,
  sinSismos: false,
};

describe("textoFalloMapa", () => {
  it("si el teléfono no tiene red dice que es eso; si no, invita a revisar o a recargar", () => {
    for (const fallos of [1, 3]) {
      expect(textoFalloMapa({ fallos, sinConexion: true })).toContain("Parece que no hay conexión");
    }
    expect(textoFalloMapa({ fallos: 1, sinConexion: false })).toContain("Revisa tu conexión");
    expect(textoFalloMapa({ fallos: 2, sinConexion: false })).toContain("recarga la página");
  });
});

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
