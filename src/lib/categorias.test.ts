import { describe, expect, it } from "vitest";
import { CATEGORIAS, categoriaPorIndice, obtenerCategoria, opcionDelTexto, textoAlElegirCategoria, textoConOpcion } from "./categorias";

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

describe("la tarjeta «Actividad sospechosa» y sus opciones describen hechos (ADR-172)", () => {
  const { descripcionCorta, ejemplos, sugerencias } = obtenerCategoria("actividad_sospechosa");

  it.each([descripcionCorta, ejemplos, ...sugerencias])("«%s» dice qué pasa, no cómo es alguien", (texto) => {
    expect(texto).not.toMatch(/alguien|persona|sujeto|gente|merode|vigil|sospechos|extrañ|raro|rara|no cuadra/i);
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

describe("la opción rápida y lo que la persona escribe (ADR-172)", () => {
  const [poste = "", cable = ""] = obtenerCategoria("infraestructura").sugerencias;
  const con = (texto: string, opcion: string | null) => textoConOpcion("infraestructura", texto, opcion);

  it("sin nada escrito, el texto es la opción; al cambiarla o quitarla no queda la anterior", () => {
    expect(con("", poste)).toBe(poste);
    expect(con("   ", poste)).toBe(poste);
    expect(con(poste, cable)).toBe(cable);
    expect(con(poste, null)).toBe("");
  });

  it("lo escrito a mano no se pierde al tocar, cambiar o quitar una opción", () => {
    expect(con("En la esquina del parque", poste)).toBe(`${poste}. En la esquina del parque`);
    expect(con(`${poste} en la esquina`, cable)).toBe(`${cable} en la esquina`);
    expect(con(`${poste}. En la esquina`, null)).toBe("En la esquina");
  });

  it("si la opción no cabe con lo escrito, manda lo escrito", () => {
    const largo = "a".repeat(275);
    expect(con(largo, poste)).toBe(largo);
  });

  it("la opción sigue marcada aunque se le agregue algo", () => {
    expect(opcionDelTexto("infraestructura", `${poste} en la esquina`)).toBe(poste);
    expect(opcionDelTexto("infraestructura", "Un hueco")).toBeNull();
    expect(opcionDelTexto("actividad_sospechosa", poste)).toBeNull();
  });

  it("ninguna opción empieza igual que otra: se marcaría la que no es", () => {
    for (const { sugerencias } of CATEGORIAS)
      for (const a of sugerencias) expect(sugerencias.filter((b) => b.startsWith(a))).toEqual([a]);
  });

  it("las opciones dicen qué pasa, no señalan a alguien", () => {
    for (const s of CATEGORIAS.flatMap((c) => c.sugerencias))
      expect(s).not.toMatch(/sospechos|merode|persona|gente|sujeto|hombre|mujer|joven|extranjer|vecino/i);
  });
});
