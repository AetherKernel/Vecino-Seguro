import { decode } from "@auth/core/jwt";
import { derivarIdentidadDeCuenta } from "../../../src/lib/identidad";
import type { Config } from "../config";

/**
 * Sesion del vecino, leida de la cookie de Auth.js (ADR-105, ADR-106).
 *
 * Vercel conserva el login con Google y reenvia `/api/...` con la cookie intacta. Aqui
 * se descifra con el mismo AUTH_SECRET y el nombre de la cookie como sal, que es como
 * Auth.js v5 la firma. El `sub` (id estable de la cuenta de Google) alimenta la misma
 * derivacion que usaba el cliente, asi el alias de cada vecino no cambia.
 *
 * El cliente nunca elige el autor: lo unico que sale de aqui es lo que dice el servidor.
 */

export interface Sesion {
  /** Direccion pseudonima. Nunca sale por la API. */
  direccion: string;
  seudonimo: string;
}

/** Nombre con el que Auth.js guarda la cookie: con `__Secure-` cuando va por https. */
export const NOMBRES_COOKIE_SESION = [
  "__Secure-authjs.session-token",
  "authjs.session-token",
] as const;

export const CABECERA_DEMO = "x-vecino-demo";
const ID_DEMO_VALIDO = /^[A-Za-z0-9_-]{1,64}$/;

/** Tope defensivo: una cookie de sesion de Auth.js pesa pocos cientos de bytes. */
const MAX_BYTES_COOKIES = 16 * 1024;

function analizarCookies(cabecera: string): Map<string, string> {
  const cookies = new Map<string, string>();
  for (const trozo of cabecera.split(";")) {
    const igual = trozo.indexOf("=");
    if (igual < 1) continue;
    const nombre = trozo.slice(0, igual).trim();
    if (!cookies.has(nombre)) cookies.set(nombre, trozo.slice(igual + 1).trim());
  }
  return cookies;
}

/**
 * Reune el valor de una cookie, incluidas las partidas `.0`, `.1`... que Auth.js genera
 * cuando el token pasa de ~4 KB.
 */
function valorDeCookie(cookies: Map<string, string>, nombre: string): string | null {
  const entera = cookies.get(nombre);
  if (entera) return entera;

  const partes: string[] = [];
  for (let i = 0; ; i += 1) {
    const parte = cookies.get(`${nombre}.${i.toString()}`);
    if (parte === undefined) break;
    partes.push(parte);
  }
  return partes.length > 0 ? partes.join("") : null;
}

async function sesionDeCookie(cabeceraCookie: string, secreto: string): Promise<string | null> {
  const cookies = analizarCookies(cabeceraCookie);
  for (const nombre of NOMBRES_COOKIE_SESION) {
    const token = valorDeCookie(cookies, nombre);
    if (!token) continue;
    try {
      const carga = await decode({ token, secret: secreto, salt: nombre });
      const sub = carga?.sub;
      if (typeof sub === "string" && sub.length > 0) return sub;
    } catch {
      // Cookie manipulada, vencida o de otro secreto: es lo mismo que no tener sesion.
    }
  }
  return null;
}

/** null = sin sesion valida. Nunca lanza. */
export async function leerSesion(
  cabeceras: Headers,
  config: Config,
  ahora: number,
): Promise<Sesion | null> {
  let idCuenta: string | null = null;

  if (config.sesionDemo) {
    const demo = cabeceras.get(CABECERA_DEMO);
    if (demo && ID_DEMO_VALIDO.test(demo)) idCuenta = `demo:${demo}`;
  }

  if (!idCuenta && config.authSecret) {
    const cookie = cabeceras.get("cookie");
    if (cookie && cookie.length <= MAX_BYTES_COOKIES) {
      idCuenta = await sesionDeCookie(cookie, config.authSecret);
    }
  }

  if (!idCuenta) return null;
  const identidad = await derivarIdentidadDeCuenta(idCuenta, ahora);
  return { direccion: identidad.direccion, seudonimo: identidad.seudonimo };
}
