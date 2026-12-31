import { describe, expect, it } from "vitest";
import {
  DECIMALES_PRECISION,
  aMicrogrados,
  cajaAlrededor,
  desdeMicrogrados,
  distanciaMetros,
  posicionesParaMapa,
  truncarCoordenada,
  zonaIdDe,
} from "./geo";

describe("privacidad de la coordenada", () => {
  it("redondea a 3 decimales antes de que la coordenada salga del dispositivo (ADR-115)", () => {
    const exacta = { lat: -12.04638917, lng: -77.04279331 };
    expect(truncarCoordenada(exacta)).toEqual({ lat: -12.046, lng: -77.043 });
    expect(DECIMALES_PRECISION).toBe(3);
  });

  it("el redondeo deja un error de unos 100 m como máximo y nunca menos de lo que dice la interfaz", () => {
    const exacta = { lat: -12.04638917, lng: -77.04279331 };
    expect(distanciaMetros(exacta, truncarCoordenada(exacta))).toBeLessThan(80);
    // El peor caso del redondeo (la esquina de la celda) en Lima.
    const peor = { lat: -12.0465, lng: -77.0425 };
    expect(distanciaMetros(peor, truncarCoordenada(peor))).toBeLessThan(80);
    // Dos puntos a 40 m de distancia pueden caer en la misma celda: ya no se distingue la puerta.
    const a = { lat: -12.04601, lng: -77.04301 };
    const b = { lat: -12.04637, lng: -77.04299 };
    expect(truncarCoordenada(a)).toEqual(truncarCoordenada(b));
  });

  it("al dibujar, los avisos que comparten celda se reparten y los únicos no se mueven", () => {
    const celda = { lat: -12.046, lng: -77.043 };
    const avisos = [
      { id: "b", coordenada: celda },
      { id: "a", coordenada: celda },
      { id: "c", coordenada: { lat: -12.05, lng: -77.04 } },
    ];
    const pos = posicionesParaMapa(avisos);
    expect(pos.get("c")).toEqual({ lat: -12.05, lng: -77.04 });
    const pa = pos.get("a")!;
    const pb = pos.get("b")!;
    expect(pa).not.toEqual(pb);
    expect(distanciaMetros(pa, celda)).toBeLessThan(25);
    expect(distanciaMetros(pb, celda)).toBeLessThan(25);
    expect(distanciaMetros(pa, pb)).toBeGreaterThan(20);
  });
});

describe("microgrados (formato de los contratos)", () => {
  it("convierte a entero ida y vuelta", () => {
    expect(aMicrogrados(-12.0464)).toBe(-12046400);
    expect(desdeMicrogrados(-12046400)).toBeCloseTo(-12.0464, 6);
  });

  it("entra en int32", () => {
    expect(Math.abs(aMicrogrados(-90))).toBeLessThan(2 ** 31);
    expect(Math.abs(aMicrogrados(180))).toBeLessThan(2 ** 31);
  });
});

describe("zonas", () => {
  it("dos puntos de la misma cuadra caen en la misma zona", () => {
    expect(zonaIdDe({ lat: -12.0464, lng: -77.0428 })).toBe(
      zonaIdDe({ lat: -12.0466, lng: -77.043 }),
    );
  });

  it("dos distritos distintos caen en zonas distintas", () => {
    expect(zonaIdDe({ lat: -12.0464, lng: -77.0428 })).not.toBe(
      zonaIdDe({ lat: -11.9895, lng: -77.0055 }),
    );
  });
});

describe("distancia", () => {
  it("un grado de latitud son ~111 km", () => {
    const d = distanciaMetros({ lat: -12, lng: -77 }, { lat: -13, lng: -77 });
    expect(d).toBeGreaterThan(110_000);
    expect(d).toBeLessThan(112_000);
  });

  it("la distancia a si mismo es cero", () => {
    expect(distanciaMetros({ lat: -12.0464, lng: -77.0428 }, { lat: -12.0464, lng: -77.0428 })).toBe(
      0,
    );
  });
});

describe("cajaAlrededor", () => {
  it("nunca deja fuera algo que este dentro del radio, en ninguna direccion ni latitud", () => {
    for (const lat of [-18.3, -12.05, 0, 45, -60]) {
      const centro = { lat, lng: -77.03 };
      const { min, max } = cajaAlrededor(centro, 300);
      for (let grados = 0; grados < 360; grados += 5) {
        const rumbo = (grados * Math.PI) / 180;
        const dLat = (300 / 111_195) * Math.cos(rumbo);
        const punto = { lat: lat + dLat, lng: centro.lng + ((300 / 111_195) * Math.sin(rumbo)) / Math.cos((lat * Math.PI) / 180) };
        expect(distanciaMetros(centro, punto)).toBeCloseTo(300, 0);
        expect(punto.lat > min.lat && punto.lat < max.lat && punto.lng > min.lng && punto.lng < max.lng).toBe(true);
      }
      expect(distanciaMetros(centro, max)).toBeLessThan(500);
    }
  });
});
