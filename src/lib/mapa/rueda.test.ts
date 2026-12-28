import { describe, expect, it } from "vitest";
import { VELOCIDAD_NORMAL, VELOCIDAD_RATON, velocidadDeRueda, zoomDePagina } from "./rueda";

const evento = (deltaY: number, wheelDeltaY?: number, extra = {}) => ({ deltaX: 0, deltaY, wheelDeltaY, ctrlKey: false, ...extra });

describe("solo la rueda del ratón acerca el mapa más rápido (VS-43)", () => {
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

  it("con el zoom del navegador sigue siendo un ratón (V2-145)", () => {
    // Leído de Edge con los mensajes de rueda de Windows: uno y dos golpes en cada zoom.
    const leido: Array<[number, number, number]> = [
      [0.5, 240, 480], [2 / 3, 179, 359], [0.75, 160, 320], [0.8, 149, 299], [0.9, 133, 266],
      [1.1, 109, 218], [1.25, 96, 192], [1.5, 80, 160],
    ];
    for (const [zoom, uno, dos] of leido)
      for (const valor of [uno, dos]) expect(velocidadDeRueda(evento(-100 / zoom, valor), zoom), `${zoom}`).toBe(VELOCIDAD_RATON);
  });

  it("con zoom, dos dedos y pellizco siguen igual, y un valor de otro zoom no cuenta", () => {
    for (const y of [-14, -61, -113]) expect(velocidadDeRueda(evento(y, -3 * y), 1.25)).toBe(VELOCIDAD_NORMAL);
    expect(velocidadDeRueda(evento(-80, 96, { ctrlKey: true }), 1.25)).toBe(VELOCIDAD_NORMAL);
    for (const zoom of [1, 1.1, 1.5]) expect(velocidadDeRueda(evento(-80, 96), zoom)).toBe(VELOCIDAD_NORMAL);
  });

  it("el zoom sale del ancho de la ventana; si no se parece a ninguno, es como no tenerlo", () => {
    expect(zoomDePagina(900, 818)).toBe(1.1);
    expect(zoomDePagina(1296, 1024)).toBe(1.25);
    expect(zoomDePagina(1280, 1280)).toBe(1);
    // Con un panel del navegador abierto al lado, o con más zoom del que se distingue bien.
    expect(zoomDePagina(1280, 900)).toBe(1);
    expect(zoomDePagina(1200, 600)).toBe(1);
  });

  it("si el navegador no dice qué es, se queda la velocidad de siempre", () => {
    expect(velocidadDeRueda(evento(-100))).toBe(VELOCIDAD_NORMAL);
    expect(velocidadDeRueda(evento(0, 0))).toBe(VELOCIDAD_NORMAL);
  });
});
