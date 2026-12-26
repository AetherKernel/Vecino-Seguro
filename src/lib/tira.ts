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
