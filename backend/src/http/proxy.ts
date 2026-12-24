import { createHash, timingSafeEqual } from "node:crypto";

/**
 * Prueba de que la peticion paso por Vercel (ADR-132). Se comparan los SHA-256, siempre de 32 bytes:
 * el tiempo de respuesta no dice cuantos caracteres se acertaron ni el largo del secreto.
 */
export function crearComprobadorDeProxy(secreto: string): (recibido: string | undefined) => boolean {
  const huella = (texto: string) => createHash("sha256").update(texto).digest();
  const esperado = huella(secreto);
  return (recibido) => timingSafeEqual(huella(recibido ?? ""), esperado);
}

/** La IP tal cual, o «sin-ip» si falta o es demasiado larga para serlo. */
export function ipValida(texto: string | undefined): string {
  const ip = texto?.trim();
  return ip && ip.length <= 64 ? ip : "sin-ip";
}
