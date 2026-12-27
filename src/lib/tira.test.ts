import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { cuantoCorrer, ladosConMas, pasoDeRueda } from "./tira";

const tira = { left: 12, right: 363 };

describe("la tira de filtros se corre hasta ver entero al elegido", () => {
  it("si ya se ve, no se mueve", () => {
    expect(cuantoCorrer({ left: 112, right: 250 }, tira)).toBe(0);
    expect(cuantoCorrer({ left: 36, right: 339 }, tira)).toBe(0);
  });

  it("cortado a la derecha o a la izquierda, se corre lo justo y asoma el de al lado", () => {
    expect(cuantoCorrer({ left: 262, right: 420 }, tira)).toBe(420 + 24 - 363);
    expect(cuantoCorrer({ left: -40, right: 60 }, tira)).toBe(-40 - 24 - 12);
  });

  it("si no cabe entero, se ve desde donde empieza", () => {
    const corre = cuantoCorrer({ left: 200, right: 700 }, tira);
    expect(200 - corre).toBe(12 + 24);
  });
});

describe("la tira de filtros dice que sigue y la mueve la rueda (V2-106)", () => {
  const rueda = (deltaY: number, deltaX = 0, deltaMode = 0) => ({ deltaX, deltaY, deltaMode });

  it("marca los lados que quedan por ver", () => {
    expect(ladosConMas(0, 400, 400)).toBeNull();
    expect(ladosConMas(0, 400, 560)).toBe("derecha");
    expect(ladosConMas(80, 400, 560)).toBe("ambos");
    expect(ladosConMas(159.5, 400, 560)).toBe("izquierda");
  });

  it("la rueda corre la tira solo hacia donde queda algo", () => {
    expect(pasoDeRueda(rueda(100), 0, 400, 560)).toBe(100);
    expect(pasoDeRueda(rueda(3, 0, 1), 0, 400, 560)).toBe(120);
    expect(pasoDeRueda(rueda(-100), 0, 400, 560)).toBe(0);
    expect(pasoDeRueda(rueda(100), 160, 400, 560)).toBe(0);
    expect(pasoDeRueda(rueda(10, 40), 0, 400, 560)).toBe(0);
  });
});

describe("los chips en tira escuchan la rueda y marcan el borde (V2-106)", () => {
  const leer = (ruta: string) => readFileSync(new URL(ruta, import.meta.url), "utf8");

  it("está conectado", () => {
    const grupo = leer("../components/movimiento/Seleccion.tsx");
    expect(grupo).toContain('tira.addEventListener("wheel", alRodar, { passive: false })');
    expect(grupo).toContain("tira.dataset.mas = mas");
    expect(leer("../app/globals.css")).toContain('[data-mas="derecha"]');
  });
});
