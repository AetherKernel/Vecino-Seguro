import { describe, expect, it } from "vitest";
import { CENTRO_LIMA, encuadreDeTodos, encuadreInicial, fijarEncuadre, SIN_DATOS_ENCUADRE, zoomParaMargen } from "./encuadre";

const aviso = (lat: number, lng: number) => ({ coordenada: { lat, lng } });

describe("encuadreInicial", () => {
  it("sin ubicación ni avisos, Lima", () => {
    expect(encuadreInicial(null, [])).toEqual({ centro: CENTRO_LIMA, zoom: 12 });
  });

  it("con un solo punto, ese punto de cerca", () => {
    const yo = { lat: -12.12, lng: -77.03 };
    expect(encuadreInicial(yo, [])).toEqual({ centro: yo, zoom: 14 });
    expect(encuadreInicial(null, [aviso(-12.1, -77.0)])).toEqual({
      centro: { lat: -12.1, lng: -77.0 },
      zoom: 14,
    });
  });

  it("muestra a la vez los avisos y la ubicación de la persona", () => {
    const yo = { lat: -12.12, lng: -77.03 };
    const e = encuadreInicial(yo, [aviso(-11.9, -77.05), aviso(-12.0, -77.0)]);
    // La caja es de ~0.22° de alto: no cabe a zoom 13 en 300 px.
    expect(e.zoom).toBeLessThan(13);
    expect(e.centro.lat).toBeCloseTo(-12.01, 2);
  });

  it("no depende del orden en que llegaron los avisos", () => {
    const a = [aviso(-11.9, -77.0), aviso(-12.1, -77.1), aviso(-12.0, -77.05), aviso(-12.2, -77.0)];
    expect(encuadreInicial(null, a)).toEqual(encuadreInicial(null, [...a].reverse()));
  });

  it("un aviso perdido lejos no encoge todo cuando hay 10 o más", () => {
    const cerca = Array.from({ length: 12 }, (_, i) =>
      aviso(-12.05 + i * 0.002, -77.03 + i * 0.002),
    );
    const con = encuadreInicial(null, [...cerca, aviso(-11.2, -77.9)]);
    const sin = encuadreInicial(null, cerca);
    expect(con.zoom).toBeGreaterThanOrEqual(sin.zoom - 1);
  });

  it("con letra al doble a 320 px (92 px libres) se aleja un nivel más; con la letra normal, no (ADR-154)", () => {
    const lima = Array.from({ length: 12 }, (_, i) => aviso(-12.15 + i * 0.02, -77.05));
    expect(encuadreInicial(null, lima, { ancho: 232, alto: 92 }).zoom).toBeLessThan(9);
    expect(encuadreInicial(null, lima, { ancho: 232, alto: 92 }).zoom).toBeGreaterThanOrEqual(8);
    expect(encuadreInicial(null, lima, { ancho: 232, alto: 128 }).zoom).toBeGreaterThanOrEqual(9);
  });

  it("si basta alejarse medio nivel, los de la orilla también entran (V2-107)", () => {
    const cerca = Array.from({ length: 12 }, (_, i) => aviso(-12.05 + i * 0.01, -77.03));
    const orilla = aviso(-12.07, -77.03);
    const libre = { ancho: 440, alto: 480 };
    const { centro, zoom } = encuadreInicial(null, [...cerca, orilla], libre);
    const y = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));
    for (const { coordenada } of [...cerca, orilla]) {
      const px = Math.abs(y(coordenada.lat) - y(centro.lat)) * ((512 * 2 ** zoom) / (2 * Math.PI));
      expect(px).toBeLessThanOrEqual(libre.alto / 2);
    }
  });

  it("el zoom queda entre 9 y 14", () => {
    const e = encuadreInicial(null, [aviso(-5, -80), aviso(-18, -70)]);
    expect(e.zoom).toBe(9);
  });
});

describe("fijarEncuadre", () => {
  const yo = { lat: -12.12, lng: -77.03 };
  const avisos = [aviso(-12.1, -77.0)];

  it("se queda con la primera ubicación: una lectura nueva del GPS no mueve el mapa", () => {
    const primero = fijarEncuadre(SIN_DATOS_ENCUADRE, { usuario: yo, avisos });
    expect(primero).toEqual({ usuario: yo, avisos });
    const segundo = fijarEncuadre(primero, { usuario: { lat: -12.1201, lng: -77.0301 }, avisos });
    expect(segundo).toBe(primero);
  });

  it("los avisos y la ubicación pueden llegar en cualquier orden, cada uno una vez", () => {
    const conAvisos = fijarEncuadre(SIN_DATOS_ENCUADRE, { usuario: null, avisos });
    const completo = fijarEncuadre(conAvisos, { usuario: yo, avisos: [...avisos, aviso(-11.9, -77)] });
    expect(completo).toEqual({ usuario: yo, avisos });
  });

  it("sin nada nuevo devuelve el mismo objeto", () => {
    expect(fijarEncuadre(SIN_DATOS_ENCUADRE, { usuario: null, avisos: [] })).toBe(SIN_DATOS_ENCUADRE);
  });
});

it("al ir a la persona, el círculo de un margen amplio cabe entero; con GPS se acerca como siempre (V2-097)", () => {
  expect([null, 12, 500].map((m) => zoomParaMargen(m, -12.12, 200))).toEqual([15, 15, 15]);
  for (const [margen, lado] of [[600, 160], [2000, 200], [5000, 160], [5000, 750]] as const) {
    const zoom = zoomParaMargen(margen, -12.12, lado);
    const metrosPorPx = (40_075_017 * Math.cos((12.12 * Math.PI) / 180)) / (512 * 2 ** zoom);
    expect((2 * margen) / metrosPorPx, `${margen} m en ${lado} px`).toBeLessThanOrEqual(lado);
  }
  expect(zoomParaMargen(80_000, -12.12, 160)).toBe(9);
});

describe("el encuadre inicial cabe en lo que no tapan los filtros (V2-107)", () => {
  const avisos = [
    { coordenada: { lat: -12.16, lng: -77.1 } },
    { coordenada: { lat: -11.94, lng: -76.94 } },
  ];

  it("con poco mapa libre se aleja hasta que entra", () => {
    const { zoom } = encuadreInicial(null, avisos, { ancho: 360, alto: 190 });
    // A 512·2^z px el mundo, el alto de los avisos cabe en lo libre.
    const y = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));
    expect(((y(-11.94) - y(-12.16)) * 512 * 2 ** zoom) / (2 * Math.PI)).toBeLessThanOrEqual(190);
    expect(zoom).toBeLessThan(encuadreInicial(null, avisos).zoom);
  });

  it("con un mapa grande se acerca, y todo sigue entrando (VS-26)", () => {
    const { zoom } = encuadreInicial(null, avisos, { ancho: 900, alto: 900 });
    const y = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));
    expect(((y(-11.94) - y(-12.16)) * 512 * 2 ** zoom) / (2 * Math.PI)).toBeLessThanOrEqual(900);
    expect(zoom).toBeGreaterThan(encuadreInicial(null, avisos).zoom);
  });
});

describe("si los avisos no entran pero sus grupos sí, el mapa se centra en los grupos (V2-107)", () => {
  // Como Lima: mucho al centro y al norte, y un grupo de cuatro al sur que quedaba bajo los créditos.
  const racimo = (lat: number, lng: number, n: number) =>
    Array.from({ length: n }, (_, i) => aviso(lat + ((i % 5) - 2) * 0.006, lng + ((i % 3) - 1) * 0.008));
  const lima = [
    ...racimo(-11.975, -77.05, 20),
    ...racimo(-12.057, -77.118, 4),
    ...racimo(-12.026, -76.918, 3),
    ...racimo(-12.12, -77.02, 29),
    ...racimo(-12.207, -76.937, 4),
  ];
  const y = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));
  const pxBajoElCentro = (lat: number, e: { centro: { lat: number }; zoom: number }) =>
    ((y(e.centro.lat) - y(lat)) * 512 * 2 ** e.zoom) / (2 * Math.PI);

  it("a 360×640 y a 640×360, el grupo del sur y el del norte se pueden tocar, sin alejarse", () => {
    for (const libre of [{ ancho: 272, alto: 208 }, { ancho: 227, alto: 212 }]) {
      const e = encuadreInicial(null, lima, libre);
      expect(e.zoom).toBe(9);
      expect(pxBajoElCentro(-12.207, e)).toBeLessThanOrEqual(libre.alto / 2 - 10);
      expect(pxBajoElCentro(-11.975, e)).toBeGreaterThanOrEqual(-libre.alto / 2 + 10);
    }
  });

  it("si ni los grupos entran (320×568), se queda con la mayoría, sin el del sur", () => {
    const e = encuadreInicial(null, lima, { ancho: 232, alto: 128 });
    expect(e.zoom).toBe(9);
    expect(pxBajoElCentro(-12.207, e)).toBeGreaterThan(64);
    expect(Math.abs(pxBajoElCentro(-12.057, e))).toBeLessThan(64);
  });

  it("la ubicación de la persona también tiene que entrar", () => {
    const libre = { ancho: 272, alto: 208 };
    const yo = { lat: -12.25, lng: -76.95 };
    const e = encuadreInicial(yo, lima, libre);
    const sinMi = encuadreInicial(null, lima, libre);
    expect(pxBajoElCentro(yo.lat, e)).toBeLessThan(pxBajoElCentro(yo.lat, sinMi));
  });
});

describe("«Ver todos» (VS-26)", () => {
  const cerca = Array.from({ length: 30 }, (_, i) => aviso(-12.05 + i * 0.002, -77.03 + i * 0.002));
  const todos = [...cerca, aviso(-11.2, -77.9)];

  it("no deja fuera ni al más lejano", () => {
    for (const libre of [{ ancho: 360, alto: 190 }, { ancho: 1200, alto: 700 }]) {
      const { centro, zoom } = encuadreDeTodos(todos, libre)!;
      const pxPorRad = (512 * 2 ** zoom) / (2 * Math.PI);
      const y = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));
      for (const { coordenada: c } of todos) {
        expect(Math.abs(((c.lng - centro.lng) * Math.PI) / 180) * pxPorRad).toBeLessThanOrEqual(libre.ancho / 2);
        expect(Math.abs(y(c.lat) - y(centro.lat)) * pxPorRad).toBeLessThanOrEqual(libre.alto / 2);
      }
    }
  });

  it("con un solo aviso se queda cerca, y sin avisos no hay a dónde ir", () => {
    const libre = { ancho: 360, alto: 190 };
    expect(encuadreDeTodos([aviso(-12.1, -77)], libre)).toEqual({ centro: { lat: -12.1, lng: -77 }, zoom: 14 });
    expect(encuadreDeTodos([], libre)).toBeNull();
  });
});
