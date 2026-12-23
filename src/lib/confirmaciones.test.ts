import { describe, expect, it } from "vitest";
import { textoConfirmaciones } from "./confirmaciones";

describe("textoConfirmaciones", () => {
  it("dice cuantos vecinos lo confirmaron", () => {
    expect(textoConfirmaciones(0)).toBe("Todavia ningun vecino lo confirmo");
    expect(textoConfirmaciones(1)).toBe("1 vecino lo confirmo");
    expect(textoConfirmaciones(3)).toBe("3 vecinos lo confirmaron");
  });

  it("nunca habla de montos, puntos ni recompensas", () => {
    for (const n of [0, 1, 2, 10]) {
      expect(textoConfirmaciones(n)).not.toMatch(/VSG|recompensa|punto|token|saldo/i);
    }
  });
});
