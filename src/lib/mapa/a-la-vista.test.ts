import { describe, expect, it } from "vitest";
import { hayFamiliarAbajo, sinAvisosALaVista } from "./a-la-vista";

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

describe("¿un familiar quedó donde van las pastillas? (VS-69)", () => {
  // El mapa mide 420 de alto: con letra de 16 la franja empieza en 308; con letra de 24, en 252.
  it("abajo, sí; aunque asome por un lado", () => {
    for (const p of [{ x: 40, y: 360 }, { x: 40, y: 308 }, { x: -20, y: 320 }, { x: 195, y: 440 }]) {
      expect(hayFamiliarAbajo([p], caja, 16), `${p.x},${p.y}`).toBe(true);
    }
  });

  it("al centro, arriba o fuera del mapa, no: las pastillas siguen", () => {
    for (const p of [{ x: 195, y: 250 }, { x: 40, y: 307 }, { x: -30, y: 360 }, { x: 40, y: 460 }]) {
      expect(hayFamiliarAbajo([p], caja, 16), `${p.x},${p.y}`).toBe(false);
    }
  });

  it("con letra grande las pastillas suben, y la franja con ellas", () => {
    expect(hayFamiliarAbajo([{ x: 40, y: 260 }], caja, 24)).toBe(true);
  });

  it("sin familiares, no", () => {
    expect(hayFamiliarAbajo([], caja, 16)).toBe(false);
  });
});
