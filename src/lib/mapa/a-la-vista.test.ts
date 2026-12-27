import { describe, expect, it } from "vitest";
import { sinAvisosALaVista } from "./a-la-vista";

const caja = { ancho: 390, alto: 420, arriba: 118, abajo: 36 };

describe("¿queda algún aviso a la vista? (VS-26)", () => {
  it("basta uno en la parte libre", () => {
    expect(sinAvisosALaVista([{ x: -200, y: 200 }, { x: 195, y: 250 }], caja)).toBe(false);
  });

  it("los que quedaron fuera, bajo los filtros o bajo los créditos no cuentan", () => {
    const fuera = [
      { x: -12, y: 250 },
      { x: 402, y: 250 },
      { x: 195, y: 100 },
      { x: 195, y: 400 },
    ];
    for (const p of fuera) expect(sinAvisosALaVista([p], caja), `${p.x},${p.y}`).toBe(true);
  });

  it("el que asoma por el borde todavía se ve", () => {
    expect(sinAvisosALaVista([{ x: -10, y: 250 }], caja)).toBe(false);
    expect(sinAvisosALaVista([{ x: 195, y: 108 }], caja)).toBe(false);
  });

  it("sin avisos no hay nada que ofrecer", () => {
    expect(sinAvisosALaVista([], caja)).toBe(false);
  });
});
