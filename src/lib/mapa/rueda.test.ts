import { describe, expect, it } from "vitest";
import { VELOCIDAD_NORMAL, VELOCIDAD_RATON, velocidadDeRueda } from "./rueda";

const evento = (deltaY: number, wheelDeltaY?: number, extra = {}) => ({ deltaX: 0, deltaY, wheelDeltaY, ctrlKey: false, ...extra });

describe("solo la rueda del ratón acerca el mapa más rápido (ADR-161)", () => {
  it("un golpe de rueda, también con la pantalla al 125 % o varios golpes juntos", () => {
    for (const e of [evento(-100, 120), evento(100, -120), evento(-80, 120), evento(-300, 360)])
      expect(velocidadDeRueda(e)).toBe(VELOCIDAD_RATON);
  });

  it("los dos dedos en un panel táctil siguen igual, aunque vayan rápido", () => {
    for (const y of [-2, -14, -61, -113, 97]) expect(velocidadDeRueda(evento(y, -3 * y))).toBe(VELOCIDAD_NORMAL);
    expect(velocidadDeRueda(evento(-40, 120, { deltaX: 6 }))).toBe(VELOCIDAD_NORMAL);
  });

  it("el pellizco llega como rueda con Ctrl y sigue igual", () => {
    expect(velocidadDeRueda(evento(-100, 120, { ctrlKey: true }))).toBe(VELOCIDAD_NORMAL);
  });

  it("si el navegador no dice qué es, se queda la velocidad de siempre", () => {
    expect(velocidadDeRueda(evento(-100))).toBe(VELOCIDAD_NORMAL);
    expect(velocidadDeRueda(evento(0, 0))).toBe(VELOCIDAD_NORMAL);
  });
});
