import { afterEach, describe, expect, it, vi } from "vitest";
import { descifrarSobre } from "./circulo-cifrado";
import { cargarVinculoLocal, construirVinculo, guardarVinculoLocal } from "./vinculo-identidad";

describe("construirVinculo", () => {
  it("produce un hash 0x + 64 hex", async () => {
    const { hash } = await construirVinculo({ correo: "vecino@example.com" });
    expect(hash).toMatch(/^0x[0-9a-f]{64}$/);
  });

  it("da hashes distintos para el mismo contenido (clave e IV aleatorios)", async () => {
    const contenido = { correo: "vecino@example.com" };
    const a = await construirVinculo(contenido);
    const b = await construirVinculo(contenido);
    expect(a.hash).not.toBe(b.hash);
  });

  it("el sobre se puede descifrar con la clave devuelta y reconstruye el contenido", async () => {
    const contenido = { correo: "vecino@example.com", direccionFirmante: "0xabc" };
    const { sobre, claveB64 } = await construirVinculo(contenido);
    await expect(descifrarSobre(claveB64, sobre)).resolves.toEqual(contenido);
  });
});

describe("guardarVinculoLocal / cargarVinculoLocal", () => {
  const almacen = new Map<string, string>();
  const localStorageFalso = {
    getItem: (clave: string) => almacen.get(clave) ?? null,
    setItem: (clave: string, valor: string) => {
      almacen.set(clave, valor);
    },
  };

  afterEach(() => {
    almacen.clear();
    vi.unstubAllGlobals();
  });

  it("sin window, no guarda ni lanza", () => {
    expect(() =>
      guardarVinculoLocal("0xAAA", { hash: "0x1", sobre: { iv: "a", datos: "b" }, claveB64: "c", creadoEn: 1 }),
    ).not.toThrow();
    expect(cargarVinculoLocal("0xAAA")).toBeNull();
  });

  it("guarda y recupera el vinculo, sin distinguir mayusculas en la direccion", () => {
    vi.stubGlobal("window", { localStorage: localStorageFalso });
    const vinculo = { hash: "0x1", sobre: { iv: "a", datos: "b" }, claveB64: "c", creadoEn: 123 };

    guardarVinculoLocal("0xAAA", vinculo);

    expect(cargarVinculoLocal("0xaaa")).toEqual(vinculo);
  });

  it("devuelve null si no hay nada guardado o el dato es invalido", () => {
    vi.stubGlobal("window", { localStorage: localStorageFalso });
    expect(cargarVinculoLocal("0xNunca")).toBeNull();

    localStorageFalso.setItem("vecino-seguro:vinculo-identidad:v1:0xmal", "{not json");
    expect(cargarVinculoLocal("0xmal")).toBeNull();
  });
});
