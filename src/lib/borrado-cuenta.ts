import { soloLoAjeno, type AlmacenLocal } from "./registro/local";

/**
 * Borra del teléfono todo lo de la app, salvo los reportes de otras cuentas que lo comparten: en
 * modo local esa es su única copia. Sin sesión el teléfono es de una sola persona y se va todo.
 */
export function borrarDelTelefono(opciones: {
  registro: Pick<AlmacenLocal, "cargar" | "guardar">;
  conSesion: boolean;
  /** Direcciones de quien borra: la de su cuenta y la del alias local. */
  propias: readonly (string | null | undefined)[];
  borrarTodo: () => boolean;
}): void {
  const ajeno = opciones.conSesion ? soloLoAjeno(opciones.registro.cargar(), opciones.propias) : null;
  if (opciones.borrarTodo() && ajeno) opciones.registro.guardar(ajeno);
}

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
