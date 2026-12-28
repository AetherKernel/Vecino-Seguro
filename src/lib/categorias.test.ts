import { describe, expect, it } from "vitest";
import { CATEGORIAS, categoriaPorIndice, obtenerCategoria, textoAlElegirCategoria } from "./categorias";

/** La base de datos ya guarda estos indices: no se renombran ni se reordenan. */
describe("categorias", () => {
  it("son tres, con los ids e indices que fija el contrato", () => {
    expect(CATEGORIAS.map((c) => [c.id, c.indiceContrato])).toEqual([
      ["actividad_sospechosa", 0],
      ["infraestructura", 1],
      ["sismo_sentido", 2],
    ]);
    expect(categoriaPorIndice(1)?.id).toBe("infraestructura");
  });

  it("las sugerencias de un toque de las fiestas estan en su categoria", () => {
    const actividad = obtenerCategoria("actividad_sospechosa").sugerencias;
    expect(actividad).toEqual(
      expect.arrayContaining([
        "Intento de entrar a una casa",
        "Arrebato en zona de compras",
        "Venta o uso peligroso de pirotecnia",
      ]),
    );
    expect(obtenerCategoria("infraestructura").sugerencias).toContain(
      "Cables o luces que echan chispa",
    );
  });

  it("cada sugerencia cabe en una descripcion y no se repite", () => {
    for (const categoria of CATEGORIAS) {
      expect(new Set(categoria.sugerencias).size).toBe(categoria.sugerencias.length);
      for (const s of categoria.sugerencias) {
        expect(s.length).toBeGreaterThan(0);
        expect(s.length).toBeLessThanOrEqual(280);
      }
    }
  });
});

describe("el texto al volver a elegir categoría (V2-120)", () => {
  const chip = obtenerCategoria("infraestructura").sugerencias[0] ?? "";

  it("la misma categoría conserva también la opción rápida: el reintento sigue siendo el mismo aviso", () => {
    expect(textoAlElegirCategoria("infraestructura", "infraestructura", chip)).toBe(chip);
  });

  it("otra categoría borra la opción rápida y respeta lo escrito a mano", () => {
    expect(textoAlElegirCategoria("infraestructura", "actividad_sospechosa", chip)).toBe("");
    expect(textoAlElegirCategoria("infraestructura", "actividad_sospechosa", "Vi algo raro")).toBe("Vi algo raro");
    expect(textoAlElegirCategoria(null, "infraestructura", chip)).toBe(chip);
  });
});
