import { describe, expect, it } from "vitest";
import { CATEGORIAS, categoriaPorIndice, obtenerCategoria } from "./categorias";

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
