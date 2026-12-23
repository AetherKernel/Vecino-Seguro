/**
 * Contraste de color según WCAG 2.x, sin dependencias. Funciones puras: reciben `#rrggbb` y
 * devuelven números u otros `#rrggbb`.
 */

export const HEX_ESTRICTO = /^#[0-9a-f]{6}$/;

export function esHexEstricto(valor: unknown): valor is string {
  return typeof valor === "string" && HEX_ESTRICTO.test(valor);
}

function canales(hex: string): [number, number, number] {
  return [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];
}

function lineal(canal: number): number {
  const c = canal / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

/** Luminancia relativa (0 negro, 1 blanco). */
export function luminancia(hex: string): number {
  const [r, g, b] = canales(hex).map(lineal) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Razón de contraste entre dos colores, de 1 a 21. */
export function razonContraste(a: string, b: string): number {
  const x = luminancia(a);
  const y = luminancia(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/** Color resultante de pintar `frente` con opacidad `alfa` (0 a 1) sobre `fondo`. */
export function mezclar(frente: string, fondo: string, alfa: number): string {
  const f = canales(frente);
  const g = canales(fondo);
  const partes = f.map((v, i) => Math.round(v * alfa + (g[i] ?? 0) * (1 - alfa)));
  return `#${partes.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}
