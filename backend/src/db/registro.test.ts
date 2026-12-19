import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import type { EntradaRegistro } from "../../../src/lib/api/contrato";
import {
  HASH_GENESIS,
  calcularCompromiso,
  calcularHashEntrada,
  compromisoDeSupresion,
  construirEntrada,
  contenidoCorroboracion,
  esHash,
  generarSal,
  verificarCadena,
} from "./registro";

const CONTENIDO = `0x${"ab".repeat(32)}`;

function cadena(n: number): EntradaRegistro[] {
  const entradas: EntradaRegistro[] = [];
  for (let i = 0; i < n; i++) {
    const tipo = i % 3 === 0 ? "reporte" : i % 3 === 1 ? "corroboracion" : "supresion";
    entradas.push(
      construirEntrada(entradas[i - 1] ?? null, tipo, calcularCompromiso(generarSal(), CONTENIDO), 1_700_000_000_000 + i),
    );
  }
  return entradas;
}

describe("compromiso", () => {
  it("es determinista y depende de la sal y del contenido", () => {
    const sal = Buffer.alloc(32, 7);
    expect(calcularCompromiso(sal, CONTENIDO)).toBe(calcularCompromiso(sal, CONTENIDO));
    expect(calcularCompromiso(sal, CONTENIDO)).not.toBe(calcularCompromiso(Buffer.alloc(32, 8), CONTENIDO));
    expect(calcularCompromiso(sal, CONTENIDO)).not.toBe(calcularCompromiso(sal, `0x${"cd".repeat(32)}`));
    expect(esHash(calcularCompromiso(sal, CONTENIDO))).toBe(true);
  });

  it("vector fijo: SHA-256(sal || contenido) con sal de 32 ceros", () => {
    // SHA-256 de 64 bytes: 32 ceros seguidos de 32 bytes 0xab. Fija la codificacion para siempre.
    expect(calcularCompromiso(Buffer.alloc(32), CONTENIDO)).toBe(
      "0x" + createHash("sha256").update(Buffer.concat([Buffer.alloc(32), Buffer.alloc(32, 0xab)])).digest("hex"),
    );
  });

  it("rechaza una sal que no mide 32 bytes o un contenido que no es hash", () => {
    expect(() => calcularCompromiso(Buffer.alloc(16), CONTENIDO)).toThrow();
    expect(() => calcularCompromiso(Buffer.alloc(32), "0x1234")).toThrow();
    expect(() => calcularCompromiso(Buffer.alloc(32), CONTENIDO.toUpperCase())).toThrow();
  });

  it("la sal es aleatoria", () => {
    expect(generarSal().equals(generarSal())).toBe(false);
    expect(compromisoDeSupresion()).not.toBe(compromisoDeSupresion());
  });

  it("el contenido de una corroboracion ata reporte, corroborador e instante", () => {
    const base = contenidoCorroboracion(CONTENIDO, "0xAA", 100);
    expect(base).toBe(contenidoCorroboracion(CONTENIDO, "0xaa", 100));
    expect(base).not.toBe(contenidoCorroboracion(CONTENIDO, "0xbb", 100));
    expect(base).not.toBe(contenidoCorroboracion(CONTENIDO, "0xaa", 101));
    expect(base).not.toBe(contenidoCorroboracion(`0x${"cd".repeat(32)}`, "0xaa", 100));
  });
});

describe("hashEntrada", () => {
  it("vector fijo de la codificacion canonica", () => {
    const esperado =
      "0x" +
      createHash("sha256")
        .update(
          Buffer.concat([
            Buffer.alloc(32), // hashAnterior = genesis
            Buffer.from([1]), // reporte
            Buffer.alloc(32, 0x11), // compromiso
            Buffer.from("0000018bcfe56800", "hex"), // 1_700_000_000_000 en 8 bytes big-endian
          ]),
        )
        .digest("hex");
    expect(calcularHashEntrada(HASH_GENESIS, "reporte", `0x${"11".repeat(32)}`, 1_700_000_000_000)).toBe(esperado);
  });

  it("cambia con cualquiera de sus cuatro campos", () => {
    const c = `0x${"11".repeat(32)}`;
    const base = calcularHashEntrada(HASH_GENESIS, "reporte", c, 5);
    expect(calcularHashEntrada(`0x${"00".repeat(31)}01`, "reporte", c, 5)).not.toBe(base);
    expect(calcularHashEntrada(HASH_GENESIS, "corroboracion", c, 5)).not.toBe(base);
    expect(calcularHashEntrada(HASH_GENESIS, "reporte", `0x${"12".repeat(32)}`, 5)).not.toBe(base);
    expect(calcularHashEntrada(HASH_GENESIS, "reporte", c, 6)).not.toBe(base);
  });

  it("rechaza instantes invalidos", () => {
    const c = `0x${"11".repeat(32)}`;
    expect(() => calcularHashEntrada(HASH_GENESIS, "reporte", c, -1)).toThrow();
    expect(() => calcularHashEntrada(HASH_GENESIS, "reporte", c, 1.5)).toThrow();
  });
});

describe("construirEntrada", () => {
  it("la primera parte de la genesis y las siguientes encadenan", () => {
    const [a, b] = cadena(2);
    expect(a?.secuencia).toBe(1);
    expect(a?.hashAnterior).toBe(HASH_GENESIS);
    expect(b?.secuencia).toBe(2);
    expect(b?.hashAnterior).toBe(a?.hashEntrada);
  });
});

describe("verificarCadena", () => {
  it("acepta una cadena vacia y una cadena integra", () => {
    expect(verificarCadena([])).toEqual({ valida: true, revisadas: 0 });
    expect(verificarCadena(cadena(10))).toEqual({ valida: true, revisadas: 10 });
  });

  it("detecta una entrada editada", () => {
    const entradas = cadena(5);
    const tocada = { ...entradas[2]!, registradoEn: entradas[2]!.registradoEn + 1 };
    const resultado = verificarCadena([entradas[0]!, entradas[1]!, tocada, entradas[3]!, entradas[4]!]);
    expect(resultado.valida).toBe(false);
    expect(resultado.fallaEn).toBe(3);
  });

  it("detecta un compromiso cambiado aunque se recalcule su hash (rompe el enlace siguiente)", () => {
    const entradas = cadena(4);
    const compromiso = `0x${"99".repeat(32)}`;
    const falsa = construirEntrada(entradas[0]!, "corroboracion", compromiso, entradas[1]!.registradoEn);
    const resultado = verificarCadena([entradas[0]!, falsa, entradas[2]!, entradas[3]!]);
    expect(resultado.valida).toBe(false);
    expect(resultado.fallaEn).toBe(3);
  });

  it("detecta huecos, reordenamientos y entradas faltantes", () => {
    const entradas = cadena(5);
    expect(verificarCadena([entradas[0]!, entradas[2]!]).fallaEn).toBe(3);
    expect(verificarCadena([entradas[1]!, entradas[0]!]).valida).toBe(false);
    expect(verificarCadena([entradas[0]!, entradas[0]!]).valida).toBe(false);
  });

  it("exige que la entrada 1 parta de la genesis", () => {
    const primera = { ...cadena(1)[0]!, hashAnterior: `0x${"00".repeat(31)}01` };
    expect(verificarCadena([primera]).valida).toBe(false);
  });

  it("detecta hashes mal formados y tipos desconocidos", () => {
    const [a] = cadena(1);
    expect(verificarCadena([{ ...a!, hashEntrada: "0x12" }]).valida).toBe(false);
    expect(verificarCadena([{ ...a!, compromiso: a!.compromiso.toUpperCase() }]).valida).toBe(false);
    expect(verificarCadena([{ ...a!, tipo: "otro" as never }]).valida).toBe(false);
  });

  it("verifica una pagina intermedia con ancla opcional", () => {
    const entradas = cadena(8);
    const pagina = entradas.slice(3, 6);
    expect(verificarCadena(pagina).valida).toBe(true);
    expect(verificarCadena(pagina, { hashAnteriorEsperado: entradas[2]!.hashEntrada }).valida).toBe(true);
    expect(verificarCadena(pagina, { hashAnteriorEsperado: entradas[1]!.hashEntrada }).valida).toBe(false);
  });
});
