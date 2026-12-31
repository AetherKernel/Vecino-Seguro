import type { Coordenada } from "./tipos";

/**
 * Geometria del dominio. Funciones puras, sin dependencias, testeadas.
 *
 * Dos decisiones viven aqui y tienen consecuencias de privacidad:
 *
 * 1. Las coordenadas de un aviso se redondean a 3 decimales (~110 m) ANTES de salir del dispositivo
 *    (ADR-115). Ubica la manzana, no la casa. Hasta ADR-115 eran 4 decimales (~11 m), y eso
 *    todavia deja ver una puerta. La posicion del Circulo no se redondea: viaja exacta y cifrada.
 * 2. La zona es una celda de ~550 m. Es la unidad con la que la politica anti-Sybil
 *    limita el farmeo y con la que se agregan los mapas de riesgo que se venden
 *    a municipios y aseguradoras, siempre anonimizados.
 */

/** Decimales conservados al redondear. 3 decimales ~ 110 m en el ecuador (ADR-115). */
export const DECIMALES_PRECISION = 3;

/** Lado de la celda de zona en grados. 0.005 ~ 550 m. */
export const LADO_ZONA_GRADOS = 0.005;

const RADIO_TIERRA_M = 6_371_000;

export function truncarCoordenada(c: Coordenada): Coordenada {
  const factor = 10 ** DECIMALES_PRECISION;
  return {
    lat: Math.round(c.lat * factor) / factor,
    lng: Math.round(c.lng * factor) / factor,
  };
}

/**
 * ¿La coordenada ya está redondeada a `DECIMALES_PRECISION` decimales? Es la misma regla que
 * `truncarCoordenada` aplica y que la base de datos exige en `reportes` (ADR-115): lo que no
 * cumple no se guarda.
 */
export function estaRedondeada(c: Coordenada): boolean {
  const r = truncarCoordenada(c);
  return aMicrogrados(r.lat) === aMicrogrados(c.lat) && aMicrogrados(r.lng) === aMicrogrados(c.lng);
}

/**
 * Microgrados enteros (`latE6`, `lngE6`): el formato del hash canonico. Los enteros evitan que dos clientes con
 * distinta representacion de punto flotante produzcan hashes distintos.
 */
export function aMicrogrados(valor: number): number {
  return Math.round(valor * 1_000_000);
}

export function desdeMicrogrados(valor: number): number {
  return valor / 1_000_000;
}

/** Identificador estable de la celda que contiene la coordenada. */
export function zonaIdDe(c: Coordenada): string {
  const celdaLat = Math.floor(c.lat / LADO_ZONA_GRADOS);
  const celdaLng = Math.floor(c.lng / LADO_ZONA_GRADOS);
  return `z${celdaLat}_${celdaLng}`;
}

/** Distancia en metros entre dos puntos (haversine). */
export function distanciaMetros(a: Coordenada, b: Coordenada): number {
  const radianes = (grados: number) => (grados * Math.PI) / 180;
  const dLat = radianes(b.lat - a.lat);
  const dLng = radianes(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(radianes(a.lat)) * Math.cos(radianes(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * RADIO_TIERRA_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Posicion con la que se DIBUJA cada aviso. Con la coordenada redondeada a ~110 m, varios
 * avisos de una misma manzana caen en el mismo punto y el de arriba taparia a los demas:
 * a los repetidos se les reparte en un circulo de ~20 m, menos que el propio redondeo, solo
 * para poder tocarlos. No cambia lo que se guarda ni lo que se envia.
 *
 * Con muchos en la misma esquina el circulo crece lo justo para que, donde el mapa deja de agruparlos (zoom 17),
 * dos vecinos queden a 28 px o mas, sin pasar nunca de lo que ya abarca el redondeo.
 */
export function posicionesParaMapa<T extends { id: string; coordenada: Coordenada }>(
  avisos: readonly T[],
): Map<string, Coordenada> {
  const grupos = new Map<string, T[]>();
  for (const aviso of avisos) {
    const clave = `${aviso.coordenada.lat},${aviso.coordenada.lng}`;
    const grupo = grupos.get(clave);
    if (grupo) grupo.push(aviso);
    else grupos.set(clave, [aviso]);
  }

  const RADIO_GRADOS = 0.0002;
  const RADIO_MAXIMO_GRADOS = 0.0007;
  /** 28 px en el zoom 17 de MapLibre, donde el mundo mide 512 · 2^17 px. */
  const SEPARACION_GRADOS = (28 * 360) / (512 * 2 ** 17);
  const posiciones = new Map<string, Coordenada>();
  for (const grupo of grupos.values()) {
    const ordenado = [...grupo].sort((a, b) => a.id.localeCompare(b.id));
    const justo = SEPARACION_GRADOS / (2 * Math.sin(Math.PI / Math.max(2, ordenado.length)));
    const radio = Math.min(Math.max(RADIO_GRADOS, justo), RADIO_MAXIMO_GRADOS);
    ordenado.forEach((aviso, i) => {
      if (ordenado.length === 1) {
        posiciones.set(aviso.id, aviso.coordenada);
        return;
      }
      const angulo = (2 * Math.PI * i) / ordenado.length;
      posiciones.set(aviso.id, {
        lat: aviso.coordenada.lat + radio * Math.sin(angulo),
        lng: aviso.coordenada.lng + radio * Math.cos(angulo),
      });
    });
  }
  return posiciones;
}

export function formatearCoordenada(c: Coordenada): string {
  return `${c.lat.toFixed(DECIMALES_PRECISION)}, ${c.lng.toFixed(DECIMALES_PRECISION)}`;
}

/**
 * Un rectangulo que contiene todo lo que esta a `radioM` metros o menos, y un poco mas: sirve para descartar pronto lo
 * que esta lejos, nunca para decidir que esta cerca (eso es `distanciaMetros`).
 */
export function cajaAlrededor({ lat, lng }: Coordenada, radioM: number): { min: Coordenada; max: Coordenada } {
  const dLat = (radioM / 111_000) * 1.02;
  const dLng = dLat / Math.max(0.01, Math.cos((lat * Math.PI) / 180));
  return { min: { lat: lat - dLat, lng: lng - dLng }, max: { lat: lat + dLat, lng: lng + dLng } };
}
