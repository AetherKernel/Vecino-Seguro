import { dejarSoloContactosAjenos } from "./circulo-repositorio";
import { esCirculoAjeno } from "./datos-locales";
import { conPlazo } from "./plazo";
import { soloLoAjeno, type AlmacenLocal } from "./registro/local";

/**
 * Borra del teléfono todo lo de la app, salvo los reportes y el Círculo de otras cuentas que lo
 * comparten: es su única copia. Sin sesión no se sabe de quién es cada cosa y se va todo.
 * Devuelve `false` si el navegador no dejó borrar.
 */
export function borrarDelTelefono(opciones: {
  registro: Pick<AlmacenLocal, "cargar" | "guardar">;
  conSesion: boolean;
  /** Direcciones de quien borra: la de su cuenta y la del alias local. */
  propias: readonly (string | null | undefined)[];
  /** Recibe qué claves se quedan. */
  borrarTodo: (conservar?: (clave: string) => boolean) => boolean;
  /**
   * El adaptador guarda en memoria lo que leyó. Si no lo suelta, su próxima escritura (repetir el
   * borrado cuando no se pudo cerrar la sesión) devuelve al teléfono lo recién borrado.
   */
  olvidarMemoria: () => void;
}): boolean {
  const ajeno = opciones.conSesion ? soloLoAjeno(opciones.registro.cargar(), opciones.propias) : null;
  let conservar: ((clave: string) => boolean) | undefined;
  if (opciones.conSesion) {
    const esAjeno = esCirculoAjeno(opciones.propias);
    const sinCuenta = dejarSoloContactosAjenos(opciones.propias);
    conservar = (clave) => clave === sinCuenta || esAjeno(clave);
  }
  const borrado = opciones.borrarTodo(conservar);
  if (borrado && ajeno) opciones.registro.guardar(ajeno);
  opciones.olvidarMemoria();
  return borrado;
}

/** Lo que se dice si el navegador no dejó borrar: nunca «Listo». */
export const TELEFONO_SIN_BORRAR =
  "Tu navegador no nos dejó borrar lo de este teléfono. Borra los datos del sitio desde los ajustes del navegador.";

/** Con la red colgada, preguntar por la sesión no puede retener el borrado. */
const PLAZO_SESION_MS = 5_000;

/**
 * Si la consulta de sesión falla al abrir la página, la app cree que no hay ninguna hasta que
 * vuelva la red. Antes de borrar «sin entrar» se pregunta otra vez: con la sesión abierta toca «Borrar mi
 * cuenta», que respeta lo de otras cuentas y la cierra. Sin respuesta se sigue: es lo que se ve.
 */
export async function haySesionAbierta(preguntar: () => Promise<unknown>): Promise<boolean> {
  try {
    return Boolean(await conPlazo(preguntar(), PLAZO_SESION_MS));
  } catch {
    return false;
  }
}

/** Con el canal caído, cortar los vínculos no puede retener el borrado. */
const PLAZO_REVOCAR_MS = 5_000;

/**
 * Lo que pasa en el teléfono después de borrar los avisos de la persona. El orden importa:
 *
 *  0. Se cortan los vínculos con los que comparte su ubicación, mientras aún hay claves y sesión: así
 *     la familia ve que dejó de compartir y no «Sin señal». Si falla, el borrado sigue.
 *  1. Se vacía el Círculo en memoria. Si no, una consulta que ya estaba en camino vuelve a guardar
 *     los contactos (nombres, teléfonos, claves y posiciones) mientras se cierra la sesión.
 *  2. Se borra lo guardado, antes de tocar la red: sin conexión también tiene que irse. Si el
 *     navegador no deja, se para aquí: decir «Listo» sería falso.
 *  3. Se cierra la sesión. Si falla, los datos ya no están y la persona se entera.
 */
export async function terminarBorrado(pasos: {
  revocarVinculos: () => Promise<unknown>;
  vaciarCirculo: () => void;
  /** `false` si el navegador no dejó borrar. */
  borrarLocales: () => boolean;
  /** `null` si no hay sesión abierta. */
  cerrarSesion: (() => Promise<unknown>) | null;
  irAListo: () => void;
}): Promise<"listo" | "sin_borrar" | "sesion_abierta"> {
  try {
    await conPlazo(pasos.revocarVinculos(), PLAZO_REVOCAR_MS);
  } catch {
    // Sin red o sin respuesta: los sobres caducan solos en el servidor.
  }
  pasos.vaciarCirculo();
  if (!pasos.borrarLocales()) return "sin_borrar";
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
