import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { aliasDeAntesSinExplicar,
  conservarIdentidad,
  darPorExplicadoElAlias,
  abreviarDireccion,
  cargarIdentidadExistente,
  cargarOCrearIdentidad,
  derivarIdentidadDeCuenta,
  seudonimoAnterior,
  seudonimoDeDireccion,
} from "./identidad";

const CREADO_EN = 1_754_500_000_000;

describe("identidad derivada de la cuenta (ADR-021)", () => {
  it("la misma cuenta produce siempre el mismo alias y la misma direccion", async () => {
    const a = await derivarIdentidadDeCuenta("117459302847561029384", CREADO_EN);
    const b = await derivarIdentidadDeCuenta("117459302847561029384", CREADO_EN + 999_999);

    expect(a.direccion).toBe(b.direccion);
    expect(a.seudonimo).toBe(b.seudonimo);
  });

  it("la direccion son los primeros 20 bytes del SHA-256 de la cuenta con su sal (formato congelado)", async () => {
    const id = "117459302847561029384";
    const esperado = createHash("sha256").update(`vecino-seguro:identidad:v1:${id}`).digest("hex");
    const { direccion } = await derivarIdentidadDeCuenta(id, CREADO_EN);
    expect(direccion).toBe(`0x${esperado.slice(0, 40)}`);
  });

  it("cuentas distintas producen identidades distintas", async () => {
    const a = await derivarIdentidadDeCuenta("117459302847561029384", CREADO_EN);
    const b = await derivarIdentidadDeCuenta("117459302847561029385", CREADO_EN);

    expect(a.direccion).not.toBe(b.direccion);
  });

  it("produce una direccion con el formato de una wallet", async () => {
    const { direccion } = await derivarIdentidadDeCuenta("cuenta-de-prueba", CREADO_EN);
    expect(direccion).toMatch(/^0x[0-9a-f]{40}$/);
  });

  it("no filtra el identificador de la cuenta en la direccion", async () => {
    const id = "117459302847561029384";
    const { direccion, seudonimo } = await derivarIdentidadDeCuenta(id, CREADO_EN);

    expect(direccion).not.toContain(id);
    expect(seudonimo).not.toContain(id);
  });

  it("se marca como simulada mientras no haya wallet abstraction real", async () => {
    const identidad = await derivarIdentidadDeCuenta("cuenta-de-prueba", CREADO_EN);
    expect(identidad.simulado).toBe(true);
  });
});

describe("alias legible", () => {
  it("siempre tiene dos grupos de cuatro digitos (ADR-109)", () => {
    expect(seudonimoDeDireccion("0x0000000000000000000000000000000000000001")).toBe(
      "vecino-0000-0001",
    );
    // 0x05f5e0ff = 99999999, el mayor alias posible.
    expect(seudonimoDeDireccion("0xabcdefabcdefabcdefabcdefabcdefab05f5e0ff")).toBe(
      "vecino-9999-9999",
    );
  });

  it("toma los 8 ultimos digitos hex modulo 10^8", () => {
    // 0x05f5e100 = 10^8 vuelve a cero; 0xffffffff = 4294967295.
    expect(seudonimoDeDireccion("0x1111111105f5e100")).toBe("vecino-0000-0000");
    expect(seudonimoDeDireccion("0x11111111ffffffff")).toBe("vecino-9496-7295");
    expect(seudonimoDeDireccion("0xaaaaaaaa00bc614e")).toBe("vecino-1234-5678");
  });

  it("sabe cual era el alias de la version anterior, para explicarlo en Cuenta (V2-072)", () => {
    // Los que daba esa version: los 4 ultimos digitos hex modulo 10^4.
    expect(seudonimoAnterior("0xaaaaaaaa00bc614e")).toBe("vecino-4910");
    expect(seudonimoAnterior("0x11111111ffffffff")).toBe("vecino-5535");
    expect(seudonimoAnterior("0x0000000000000001")).toBe("vecino-0001");
    expect(seudonimoAnterior("0x")).toBe("vecino-0000");
    const leer = (archivo: string) =>
      readFileSync(new URL(`../components/cuenta/${archivo}`, import.meta.url), "utf8");
    expect(leer("AvisoAliasAnterior.tsx")).toContain("antes era {seudonimoAnterior(direccion)}");
    expect(leer("PanelCuenta.tsx")).toContain("<AvisoAliasAnterior direccion={identidad.direccion} />");
  });

  it("no revienta con una direccion malformada", () => {
    expect(seudonimoDeDireccion("0x")).toBe("vecino-0000-0000");
  });
});

describe("presentacion de la direccion", () => {
  it("abrevia dejando el inicio y el final visibles", () => {
    expect(abreviarDireccion("0x7f3a19c4d2be51a8036fbc9e4471d2a8c5e60b41")).toBe("0x7f3a…0b41");
  });

  it("deja intactas las cadenas cortas", () => {
    expect(abreviarDireccion("0x1234")).toBe("0x1234");
  });
});

describe("identidad ya guardada, sin crear otra (V1-025, V2-030)", () => {
  const almacenDe = (inicial: Record<string, string>) => {
    const datos = new Map(Object.entries(inicial));
    vi.stubGlobal("window", {
      localStorage: {
        getItem: (c: string) => datos.get(c) ?? null,
        setItem: (c: string, v: string) => void datos.set(c, v),
      },
    });
    return datos;
  };
  afterEach(() => vi.unstubAllGlobals());

  it("sin nada guardado devuelve null y no escribe nada", () => {
    const datos = almacenDe({});
    expect(cargarIdentidadExistente()).toBeNull();
    expect(datos.size).toBe(0);
  });

  it("con una identidad guardada la devuelve, con el alias recalculado, sin tocar el almacén", () => {
    const direccion = "0x" + "ab".repeat(20);
    const guardada = JSON.stringify({ seudonimo: "viejo", direccion, creadoEn: 1, simulado: true });
    const datos = almacenDe({ "vecino-seguro:identidad:v1": guardada });
    const id = cargarIdentidadExistente();
    expect(id?.direccion).toBe(direccion);
    expect(id?.seudonimo).toBe(seudonimoDeDireccion(direccion));
    expect(datos.get("vecino-seguro:identidad:v1")).toBe(guardada);
  });

  it("el cambio de alias se explica solo a quien viene de la versión anterior, y se puede quitar (V2-072)", () => {
    const CLAVE = "vecino-seguro:identidad:v1";
    // Quien es nuevo: lo que crea esta versión no cuenta como de antes.
    const nuevo = almacenDe({});
    expect(aliasDeAntesSinExplicar()).toBe(false);
    cargarOCrearIdentidad();
    expect(aliasDeAntesSinExplicar()).toBe(false);
    expect(nuevo.size).toBe(1);

    const direccion = "0x" + "ab".repeat(20);
    const datos = almacenDe({
      [CLAVE]: JSON.stringify({ seudonimo: "vecino-3947", direccion, creadoEn: 1, simulado: true }),
    });
    expect(aliasDeAntesSinExplicar()).toBe(true);
    // Abrir la app no lo da por visto.
    cargarOCrearIdentidad();
    expect(aliasDeAntesSinExplicar()).toBe(true);

    darPorExplicadoElAlias();
    expect(aliasDeAntesSinExplicar()).toBe(false);
    // Sin claves nuevas, y sigue siendo la misma identidad.
    expect([...datos.keys()]).toEqual([CLAVE]);
    expect(JSON.parse(datos.get(CLAVE) ?? "{}")).toEqual({
      seudonimo: seudonimoDeDireccion(direccion),
      direccion,
      creadoEn: 1,
      simulado: true,
    });
  });

  it("un dato corrupto no cuenta como identidad, y solo cargarOCrear crea una nueva", () => {
    const datos = almacenDe({ "vecino-seguro:identidad:v1": "{no es json" });
    expect(cargarIdentidadExistente()).toBeNull();
    const nueva = cargarOCrearIdentidad();
    expect(nueva.direccion).toMatch(/^0x[0-9a-f]{40}$/);
    expect(JSON.parse(datos.get("vecino-seguro:identidad:v1") ?? "{}").direccion).toBe(
      nueva.direccion,
    );
  });
});

describe("conservarIdentidad", () => {
  const id = { seudonimo: "vecino-1", direccion: "0xabc", creadoEn: 1, simulado: true };

  it("la misma persona derivada otra vez no es un objeto nuevo: la app no vuelve a pedir los avisos", () => {
    expect(conservarIdentidad(id, { ...id, creadoEn: 2 })).toBe(id);
  });

  it("otra persona, o el mismo con otro alias, sí cambia", () => {
    const otra = { ...id, direccion: "0xdef" };
    const conOtroAlias = { ...id, seudonimo: "vecino-2" };
    expect(conservarIdentidad(id, otra)).toBe(otra);
    expect(conservarIdentidad(id, conOtroAlias)).toBe(conOtroAlias);
    expect(conservarIdentidad(null, id)).toBe(id);
  });
});
