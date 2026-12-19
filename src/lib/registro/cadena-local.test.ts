import { describe, expect, it } from "vitest";
import { CABEZA_INICIAL, HASH_ANTERIOR_INICIAL, cabezaDe, sellarEntrada, sha256Hex } from "./cadena-local";

const HASH = `0x${"a".repeat(64)}`;

describe("cadena local", () => {
  it("sha256Hex da el resumen conocido de una cadena vacia", async () => {
    expect(await sha256Hex("")).toBe(
      "0xe3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
    );
  });

  it("la primera entrada apunta al hash inicial y es la numero 1", async () => {
    const recibo = await sellarEntrada(CABEZA_INICIAL, "reporte", HASH, 1000);
    expect(recibo.secuencia).toBe(1);
    expect(recibo.hashAnterior).toBe(HASH_ANTERIOR_INICIAL);
    expect(recibo.simulado).toBe(true);
    expect(recibo.hashEntrada).toMatch(/^0x[0-9a-f]{64}$/);
  });

  it("es determinista y cambia si cambia cualquier dato", async () => {
    const base = await sellarEntrada(CABEZA_INICIAL, "reporte", HASH, 1000);
    expect(await sellarEntrada(CABEZA_INICIAL, "reporte", HASH, 1000)).toEqual(base);
    expect((await sellarEntrada(CABEZA_INICIAL, "supresion", HASH, 1000)).hashEntrada).not.toBe(base.hashEntrada);
    expect((await sellarEntrada(CABEZA_INICIAL, "reporte", HASH, 1001)).hashEntrada).not.toBe(base.hashEntrada);
    expect((await sellarEntrada(CABEZA_INICIAL, "reporte", `0x${"b".repeat(64)}`, 1000)).hashEntrada).not.toBe(base.hashEntrada);
  });

  it("encadena: la segunda entrada incluye el hash de la primera", async () => {
    const a = await sellarEntrada(CABEZA_INICIAL, "reporte", HASH, 1000);
    const b = await sellarEntrada(cabezaDe(a), "corroboracion", HASH, 2000);
    expect(b.secuencia).toBe(2);
    expect(b.hashAnterior).toBe(a.hashEntrada);
    // Si la primera fuera otra, la segunda tambien cambiaria.
    const otraA = await sellarEntrada(CABEZA_INICIAL, "reporte", HASH, 999);
    const otraB = await sellarEntrada(cabezaDe(otraA), "corroboracion", HASH, 2000);
    expect(otraB.hashEntrada).not.toBe(b.hashEntrada);
  });
});
