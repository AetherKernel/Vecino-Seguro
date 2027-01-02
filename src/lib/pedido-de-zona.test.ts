import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ESPERA_PUNTO_MS, distritoPropuesto, esperandoAlGps, respuestaDelGps } from "./pedido-de-zona";

describe("«Usar mi ubicación» en Inicio (V2-117)", () => {
  const comas = { distrito: "Comas" };

  it("mientras busca no hay respuesta, ni con el último punto guardado", () => {
    expect(respuestaDelGps("buscando", null, null)).toBeNull();
    expect(respuestaDelGps("buscando", comas, 1_000)).toBeNull();
  });

  it("un fallo o una negativa cierran el pedido: una lectura posterior ya no cambia el distrito", () => {
    expect(respuestaDelGps("error", null, 1_000)).toEqual({ sinDistrito: "error" });
    expect(respuestaDelGps("denegada", comas, 0)).toEqual({ sinDistrito: "denegada" });
  });

  it("con una lectura da su distrito, o dice que está fuera de Lima y Callao", () => {
    expect(respuestaDelGps("lista", comas, null)).toEqual({ distrito: "Comas" });
    expect(respuestaDelGps("lista", { distrito: null }, null)).toEqual({ sinDistrito: "fuera" });
  });

  it("elegir de la lista o cancelar también dejan de esperar al GPS", () => {
    const fuente = readFileSync(new URL("../components/inicio/MiZona.tsx", import.meta.url), "utf8");
    expect(fuente.match(/^\s+dejarElGps\(\);$/gm)).toHaveLength(2);
    expect(fuente).toMatch(/const dejarElGps = \(\) => \{\s*setQuiereGps\(false\);/);
  });
});

describe("con un punto demasiado impreciso no se toma distrito (VS-79, ADR-175)", () => {
  const zona = { distrito: "Comas" };

  it("no lo propone por encima de 5 km; con 5 km sí", () => {
    expect(distritoPropuesto(zona, null, 50_000)).toBeNull();
    expect(distritoPropuesto(zona, null, 5_100)).toBeNull();
    expect(distritoPropuesto(zona, null, 5_000)).toBe("Comas");
    expect(distritoPropuesto(zona, null, 20)).toBe("Comas");
  });

  it("«Usar mi ubicación» espera un punto mejor y, si no llega, lo dice sin guardar nada", () => {
    expect(respuestaDelGps("lista", zona, null, 50_000)).toBeNull();
    expect(respuestaDelGps("lista", zona, null, 50_000, true)).toEqual({ sinDistrito: "imprecisa" });
    expect(respuestaDelGps("lista", zona, null, 5_000)).toEqual({ distrito: "Comas" });
    expect(respuestaDelGps("lista", zona, null, 20, true)).toEqual({ distrito: "Comas" });
  });

  it("una lectura fallida mientras afina no corta la espera; quitar el permiso sí", () => {
    expect(respuestaDelGps("error", zona, 1_000, 50_000)).toBeNull();
    expect(respuestaDelGps("error", zona, 1_000, 50_000, true)).toEqual({ sinDistrito: "imprecisa" });
    expect(respuestaDelGps("denegada", zona, 0, 50_000)).toEqual({ sinDistrito: "denegada" });
    expect(respuestaDelGps("error", zona, 1_000, 20)).toEqual({ sinDistrito: "error" });
    expect(respuestaDelGps("error", null, 1_000)).toEqual({ sinDistrito: "error" });
  });

  it("fuera de la cobertura, con un punto así tampoco se afirma que está fuera", () => {
    expect(respuestaDelGps("lista", { distrito: null }, null, 50_000, true)).toEqual({ sinDistrito: "imprecisa" });
  });

  const tarjeta = readFileSync("src/components/inicio/MiZona.tsx", "utf8").replace(/\r\n/g, "\n");

  it("si se retira el permiso a media espera, el botón se puede volver a tocar", () => {
    expect(esperandoAlGps(true, "buscando")).toBe(true);
    expect(esperandoAlGps(true, "lista")).toBe(true);
    expect(esperandoAlGps(true, "inactiva")).toBe(false);
    expect(esperandoAlGps(false, "lista")).toBe(false);
    expect(tarjeta).toContain("disabled={porVer === null && (esperando || ");
  });

  it("la tarjeta espera con un tope, lo dice y no guarda nada", () => {
    expect(ESPERA_PUNTO_MS).toBe(10_000);
    expect(tarjeta).toContain("window.setTimeout(() => setSinEsperarMas(true), ESPERA_PUNTO_MS)");
    expect(tarjeta).toContain("Buscando un punto más exacto…");
    expect(tarjeta).toContain("distritoPropuesto(zonaDelGps, sinLecturaDesde, precisionM)");
    expect(tarjeta).toMatch(/if \("sinDistrito" in respuesta\) \{[\s\S]{0,120}return;\s*\}[\s\S]*guardarAqui\(respuesta\.distrito\);/);
  });
});
