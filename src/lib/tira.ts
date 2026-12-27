/** Cuánto se deja ver del elemento de al lado, en px: dice que la tira sigue. */
const ASOMO = 24;

type Lados = Pick<DOMRect, "left" | "right">;

/** Cuánto hay que correr una tira para que uno de sus elementos se vea entero; 0 si ya se ve. */
export function cuantoCorrer(elemento: Lados, tira: Lados): number {
  const falta = elemento.right + ASOMO - tira.right;
  const alInicio = elemento.left - ASOMO - tira.left;
  if (alInicio < 0) return alInicio;
  // Si no cabe entero, se ve desde donde empieza.
  return falta > 0 ? Math.min(falta, alInicio) : 0;
}

/** Si queda tira por ver a cada lado: es lo que se difumina en el borde (V2-106). */
export function ladosConMas(corrido: number, visible: number, total: number): "izquierda" | "derecha" | "ambos" | null {
  // Un px de sobra por los anchos con decimales.
  const izquierda = corrido > 1;
  const derecha = total - visible - corrido > 1;
  if (izquierda && derecha) return "ambos";
  return izquierda ? "izquierda" : derecha ? "derecha" : null;
}

/**
 * Cuánto corre la tira una muesca de la rueda, en px. 0 si la rueda no le toca: no hay más hacia ese lado, o el
 * gesto ya es de lado (panel táctil), que el navegador mueve solo.
 */
export function pasoDeRueda(
  { deltaX, deltaY, deltaMode }: Pick<WheelEvent, "deltaX" | "deltaY" | "deltaMode">,
  corrido: number,
  visible: number,
  total: number,
): number {
  if (Math.abs(deltaX) >= Math.abs(deltaY)) return 0;
  const mas = ladosConMas(corrido, visible, total);
  if (mas !== "ambos" && mas !== (deltaY > 0 ? "derecha" : "izquierda")) return 0;
  // Firefox cuenta en renglones.
  return deltaMode === 1 ? deltaY * 40 : deltaY;
}
