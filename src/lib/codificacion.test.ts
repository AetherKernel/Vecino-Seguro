import { Buffer } from "node:buffer";
import { describe, expect, it } from "vitest";
import { aBase64url, bytesAHex, desdeBase64url } from "./codificacion";

describe("equivalencia con la implementacion de Node (formato congelado)", () => {
  it("bytesAHex y aBase64url coinciden con Buffer para bytes aleatorios", () => {
    for (let i = 0; i < 50; i++) {
      const bytes = crypto.getRandomValues(new Uint8Array(1 + (i % 40)));
      expect(bytesAHex(bytes)).toBe(Buffer.from(bytes).toString("hex"));
      expect(aBase64url(bytes)).toBe(Buffer.from(bytes).toString("base64url"));
    }
  });
});

describe("bytesAHex", () => {
  it("codifica en minusculas, con dos digitos por byte y sin prefijo", () => {
    expect(bytesAHex(new Uint8Array([0, 1, 15, 16, 171, 255]))).toBe("00010f10abff");
  });

  it("acepta ArrayBuffer igual que Uint8Array", () => {
    const bytes = new Uint8Array([222, 173, 190, 239]);
    expect(bytesAHex(bytes.buffer)).toBe("deadbeef");
  });

  it("produce 64 caracteres para un digest SHA-256", async () => {
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("abc"));
    expect(bytesAHex(digest)).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    );
  });
});

describe("aBase64url / desdeBase64url", () => {
  it("usa el alfabeto de URL y quita el relleno", () => {
    // 0xfb 0xff en base64 estandar es "+/8=": aqui debe salir "-_8".
    expect(aBase64url(new Uint8Array([251, 255]))).toBe("-_8");
  });

  it("ida y vuelta conserva los bytes, de cualquier largo", () => {
    for (const largo of [0, 1, 2, 3, 16, 33]) {
      const bytes = crypto.getRandomValues(new Uint8Array(largo));
      expect(desdeBase64url(aBase64url(bytes))).toEqual(bytes);
    }
  });

  it("conserva texto UTF-8 no ASCII", () => {
    const original = new TextEncoder().encode("Señora Ñuñez · 🏠");
    const vuelta = desdeBase64url(aBase64url(original));
    expect(new TextDecoder().decode(vuelta ?? new Uint8Array())).toBe("Señora Ñuñez · 🏠");
  });

  it("devuelve null ante un texto que no es base64", () => {
    expect(desdeBase64url("no es base64!")).toBeNull();
  });
});
