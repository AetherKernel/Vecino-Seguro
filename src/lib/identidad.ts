import { bytesAHex } from "./codificacion";
import type { Identidad } from "./tipos";

/**
 * Identidad pseudonima (ADR-005).
 *
 * El vecino no crea ni recuerda nada: abre la app y ya tiene un alias. Sin cuenta, el
 * alias se genera en el dispositivo y se guarda localmente. Con cuenta de Google, se
 * deriva de ella (`derivarIdentidadDeCuenta`); el backend hace la misma derivacion con
 * la cookie de sesion, asi que el cliente nunca elige quien es ante la red (ADR-105).
 *
 * La identidad real NUNCA vive aqui: ni el nombre ni el correo de la cuenta llegan a la red.
 */

const CLAVE = "vecino-seguro:identidad:v1";

/** Prefijo de dominio para que el hash no coincida con el de ningun otro sistema. */
const SAL_DERIVACION = "vecino-seguro:identidad:v1:";

function hexAleatorio(bytes: number): string {
  const buffer = new Uint8Array(bytes);
  crypto.getRandomValues(buffer);
  return bytesAHex(buffer);
}

/**
 * Alias legible a partir de una direccion (ADR-109): `vecino-NNNN-NNNN`, con los 8
 * ultimos digitos hexadecimales modulo 10^8. Mismo formato para todas las identidades;
 * el backend importa esta funcion.
 */
export function seudonimoDeDireccion(direccion: string): string {
  const bruto = parseInt(direccion.slice(-8), 16);
  const numero = (Number.isNaN(bruto) ? 0 : bruto % 100_000_000).toString().padStart(8, "0");
  return `vecino-${numero.slice(0, 4)}-${numero.slice(4)}`;
}

/**
 * El alias que mostraba la version anterior para la misma direccion (`vecino-NNNN`). Solo para
 * explicar el cambio a quien lo recuerda (V2-072): los dos numeros no se parecen.
 */
export function seudonimoAnterior(direccion: string): string {
  const bruto = parseInt(direccion.slice(-4), 16);
  return `vecino-${(Number.isNaN(bruto) ? 0 : bruto % 10_000).toString().padStart(4, "0")}`;
}

function crearIdentidad(): Identidad {
  const direccion = `0x${hexAleatorio(20)}`;
  return {
    seudonimo: seudonimoDeDireccion(direccion),
    direccion,
    creadoEn: Date.now(),
    simulado: true,
  };
}

/**
 * Identidad derivada de la cuenta de Google (ADR-021).
 *
 * Entrar desde otro telefono devuelve el MISMO alias y la misma direccion, asi que
 * los reportes siguen siendo del mismo vecino. Es lo que resuelve el login: continuidad
 * entre dispositivos sin pedirle a nadie que copie una seed phrase.
 *
 * Limite declarado: esto es una derivacion de demostracion, no una funcion de derivacion
 * de claves. No produce una llave con la que firmar — produce un identificador estable.
 */
export async function derivarIdentidadDeCuenta(
  idCuenta: string,
  creadoEn: number,
): Promise<Identidad> {
  const datos = new TextEncoder().encode(`${SAL_DERIVACION}${idCuenta}`);
  const digest = await crypto.subtle.digest("SHA-256", datos);
  const hex = bytesAHex(digest);
  const direccion = `0x${hex.slice(0, 40)}`;

  return {
    seudonimo: seudonimoDeDireccion(direccion),
    direccion,
    creadoEn,
    simulado: true,
  };
}

function esIdentidad(valor: unknown): valor is Identidad {
  if (typeof valor !== "object" || valor === null) return false;
  const v = valor as Record<string, unknown>;
  return typeof v.seudonimo === "string" && typeof v.direccion === "string";
}

/**
 * La identidad que ya está guardada en este dispositivo, sin crear ninguna. La usa la pantalla de
 * «Borrar mi cuenta» para saber de quién son los datos sin que lo recién borrado reaparezca
 * (V1-025, V2-030). Solo cliente.
 */
export function cargarIdentidadExistente(): Identidad | null {
  if (typeof window === "undefined") return null;
  try {
    const guardada = window.localStorage.getItem(CLAVE);
    if (!guardada) return null;
    const parseada: unknown = JSON.parse(guardada);
    // El alias se recalcula: si cambia su formato, el guardado queda viejo (ADR-109).
    return esIdentidad(parseada)
      ? { ...parseada, seudonimo: seudonimoDeDireccion(parseada.direccion) }
      : null;
  } catch {
    return null;
  }
}

/** El alias tal como está guardado: el de la versión anterior tenía un solo grupo de cuatro cifras. */
const ALIAS_ANTERIOR = /^vecino-\d{4}$/;

/**
 * ¿Este teléfono usó la versión anterior y todavía no se explicó el cambio de alias? Esa versión guardaba
 * el alias corto al abrirse, también antes de entrar con Google, y nadie lo reescribe al actualizar.
 */
export function aliasDeAntesSinExplicar(): boolean {
  try {
    const guardada: unknown = JSON.parse(window.localStorage.getItem(CLAVE) ?? "null");
    return esIdentidad(guardada) && ALIAS_ANTERIOR.test(guardada.seudonimo);
  } catch {
    return false;
  }
}

/** Guarda el alias con el formato nuevo: la dirección es la misma, y el aviso ya no vuelve a salir. */
export function darPorExplicadoElAlias(): void {
  const identidad = cargarIdentidadExistente();
  if (!identidad) return;
  try {
    window.localStorage.setItem(CLAVE, JSON.stringify(identidad));
  } catch {
    // Sin poder guardarlo, el aviso vuelve a salir la próxima vez.
  }
}

/** Recupera la identidad del dispositivo o crea una nueva. Solo cliente. */
export function cargarOCrearIdentidad(): Identidad {
  if (typeof window === "undefined") {
    return { seudonimo: seudonimoDeDireccion("0x"), direccion: "0x", creadoEn: 0, simulado: true };
  }

  // localStorage bloqueado o dato corrupto: no hay identidad y se genera una nueva.
  const existente = cargarIdentidadExistente();
  if (existente) return existente;

  const nueva = crearIdentidad();
  try {
    window.localStorage.setItem(CLAVE, JSON.stringify(nueva));
  } catch {
    // Modo privado sin almacenamiento: la identidad dura lo que la sesion.
  }
  return nueva;
}

/**
 * Si la identidad es la misma, se conserva el objeto que ya estaba: uno nuevo haría que la app
 * volviera a pedir todos los avisos.
 */
export function conservarIdentidad(previa: Identidad | null, nueva: Identidad): Identidad {
  return previa?.direccion === nueva.direccion && previa.seudonimo === nueva.seudonimo
    ? previa
    : nueva;
}

/** Version corta de la direccion para mostrar: 0x1234…abcd */
export function abreviarDireccion(direccion: string): string {
  if (direccion.length <= 12) return direccion;
  return `${direccion.slice(0, 6)}…${direccion.slice(-4)}`;
}
