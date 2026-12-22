/**
 * Texto de las confirmaciones de un aviso (ADR-109): cuantos vecinos lo confirmaron,
 * sin montos, puntos ni rankings. Funcion pura.
 */
export function textoConfirmaciones(cantidad: number): string {
  if (cantidad <= 0) return "Todavia ningun vecino lo confirmo";
  if (cantidad === 1) return "1 vecino lo confirmo";
  return `${cantidad} vecinos lo confirmaron`;
}
