import { describe, expect, it } from "vitest";
import { grupoDe, ponerAlDia } from "./lista";
import type { FilaDeLista } from "./puertos";

const OPCIONES = { desde: 0, limite: 500 };
const fila = (id: string, creadoEn: number) => ({ id, creadoEn }) as FilaDeLista;

describe("la lista en memoria", () => {
  it("un aviso publicado y borrado mientras se leia no se queda a la vista", async () => {
    // "a" y "n206" caen en el mismo grupo, 0c. Su huella es la lista de sus avisos, y vuelve a ser la misma cuando el nuevo se borra.
    let filas = [fila("a", 1)];
    let version = 1;
    let mientrasLee = () => {};
    const repo = {
      versionDeReportes: async () => String(version),
      huellasDeReportes: async () => new Map([["0c", filas.map((f) => f.id).join()]]),
      listarReportes: async () => {
        mientrasLee();
        return filas;
      },
    };
    mientrasLee = () => {
      filas = [fila("n206", 2), fila("a", 1)];
      version = 2;
    };
    expect(["a", "n206"].map(grupoDe)).toEqual(["0c", "0c"]);
    const primera = await ponerAlDia(repo, null, OPCIONES);
    expect(primera.filas.map((f) => f.id)).toEqual(["n206", "a"]);

    mientrasLee = () => {};
    filas = [fila("a", 1)];
    version = 3;
    expect((await ponerAlDia(repo, primera, OPCIONES)).filas.map((f) => f.id)).toEqual(["a"]);
  });

  it("si nada cambio, pregunta una vez y devuelve la misma", async () => {
    let preguntas = 0;
    const repo = {
      versionDeReportes: async () => ((preguntas += 1), "1"),
      huellasDeReportes: async () => new Map([["0c", "x"]]),
      listarReportes: async () => [fila("a", 1)],
    };
    const lista = await ponerAlDia(repo, null, OPCIONES);
    preguntas = 0;
    expect(await ponerAlDia(repo, lista, OPCIONES)).toBe(lista);
    expect(preguntas).toBe(1);
  });
});
