/**
 * Lo que pasa en el teléfono después de borrar los avisos de la persona. El orden importa:
 *
 *  1. Se vacía el Círculo en memoria. Si no, una consulta que ya estaba en camino vuelve a guardar
 *     los contactos (nombres, teléfonos, claves y posiciones) mientras se cierra la sesión.
 *  2. Se borra lo guardado, antes de tocar la red: sin conexión también tiene que irse.
 *  3. Se cierra la sesión. Si falla, los datos ya no están y la persona se entera.
 */
export async function terminarBorrado(pasos: {
  vaciarCirculo: () => void;
  borrarLocales: () => void;
  /** `null` si no hay sesión abierta. */
  cerrarSesion: (() => Promise<unknown>) | null;
  irAListo: () => void;
}): Promise<"listo" | "sesion_abierta"> {
  pasos.vaciarCirculo();
  pasos.borrarLocales();
  if (!pasos.cerrarSesion) {
    pasos.irAListo();
    return "listo";
  }
  try {
    await pasos.cerrarSesion();
    return "listo";
  } catch {
    return "sesion_abierta";
  }
}
