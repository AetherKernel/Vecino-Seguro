interface PuntoPantalla {
  x: number;
  y: number;
}

/** De lo que quedó dentro del margen de toque, lo que está más cerca del dedo. */
export function masCercano<T>(
  toque: PuntoPantalla,
  candidatos: readonly T[],
  enPantalla: (candidato: T) => PuntoPantalla,
): T | undefined {
  let mejor: T | undefined;
  let menor = Infinity;
  for (const c of candidatos) {
    const p = enPantalla(c);
    const distancia = Math.hypot(p.x - toque.x, p.y - toque.y);
    if (distancia < menor) {
      menor = distancia;
      mejor = c;
    }
  }
  return mejor;
}
