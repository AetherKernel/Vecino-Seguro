import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { respuestaDelGps } from "./pedido-de-zona";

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
