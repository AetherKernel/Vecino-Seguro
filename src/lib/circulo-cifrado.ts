/**
 * Cifrado de extremo a extremo del circulo (ADR-046).
 *
 * La posicion de una persona viaja SIEMPRE cifrada: la clave AES nace en el dispositivo
 * de quien invita, viaja dentro del QR o del enlace (en el fragmento #, que el navegador
 * nunca envia al servidor), y el canal solo ve un sobre opaco {iv, datos}. Ni el servidor
 * de la app ni el proveedor del canal pueden leer donde esta nadie. Es lo que permite
 * tener transporte real sin traicionar la promesa de no guardar datos de nadie.
 *
 * AES-GCM via WebCrypto: existe igual en el navegador y en Node 22, sin dependencias.
 * GCM autentica ademas de cifrar — un sobre manipulado no descifra a basura, descifra
 * a null y se descarta.
 */

import { aBase64url, desdeBase64url } from "./codificacion";

export interface SobreCifrado {
  /** IV de 12 bytes, base64url. Uno nuevo por sobre: reutilizarlo rompe GCM. */
  iv: string;
  /** Ciphertext + tag GCM, base64url. */
  datos: string;
}

/** Clave AES-128-GCM nueva, exportada como base64url (22 caracteres). */
export async function generarClave(): Promise<string> {
  const clave = await crypto.subtle.generateKey({ name: "AES-GCM", length: 128 }, true, [
    "encrypt",
    "decrypt",
  ]);
  const cruda = new Uint8Array(await crypto.subtle.exportKey("raw", clave));
  return aBase64url(cruda);
}

/** Largo de la clave del Círculo: AES-128, 16 bytes. */
const LARGO_CLAVE_BYTES = 16;

/** Los bytes de la clave, o null si no mide lo que debe: con otra, ningún envío sale. */
function bytesDeClave(claveB64: string): Uint8Array | null {
  const cruda = desdeBase64url(claveB64);
  return cruda?.length === LARGO_CLAVE_BYTES ? cruda : null;
}

/** ¿Sirve para cifrar? Se mira al leer el código, antes de decir que se comparte algo. */
export const esClaveDeCirculo = (claveB64: string): boolean => bytesDeClave(claveB64) !== null;

async function importarClave(claveB64: string, uso: KeyUsage): Promise<CryptoKey | null> {
  const cruda = bytesDeClave(claveB64);
  if (!cruda) return null;
  try {
    return await crypto.subtle.importKey("raw", cruda as BufferSource, "AES-GCM", false, [uso]);
  } catch {
    return null;
  }
}

/**
 * Datos autenticados adicionales (AAD): texto que GCM ata al sobre sin cifrarlo ni enviarlo.
 * Si al descifrar no coincide exactamente, el sobre se descarta. Sirve para que un sobre
 * solo valga para el vinculo y el uso con los que se cifro (R-10).
 */
function aadDe(contexto: string | undefined): { additionalData: BufferSource } | Record<string, never> {
  return contexto === undefined
    ? {}
    : { additionalData: new TextEncoder().encode(contexto) as BufferSource };
}

/** Contexto de un sobre de posicion: lo ata a su vinculo. */
export function contextoDePosicion(vinculoId: string): string {
  return `vecino-seguro:circulo:posicion:v1:${vinculoId}`;
}

/**
 * Cifra un objeto JSON. Lanza solo si la clave es invalida: eso es un bug, no un dato.
 * Con `contexto` el sobre queda atado a ese texto (ver aadDe).
 */
export async function cifrarSobre(
  claveB64: string,
  contenido: unknown,
  contexto?: string,
): Promise<SobreCifrado> {
  const clave = await importarClave(claveB64, "encrypt");
  if (!clave) throw new Error("Clave de círculo inválida");

  const iv = crypto.getRandomValues(new Uint8Array(12));
  const texto = new TextEncoder().encode(JSON.stringify(contenido));
  const cifrado = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv: iv as BufferSource, ...aadDe(contexto) },
    clave,
    texto as BufferSource,
  );

  return { iv: aBase64url(iv), datos: aBase64url(new Uint8Array(cifrado)) };
}

/**
 * Descifra un sobre. Devuelve null ante CUALQUIER problema — clave equivocada, sobre
 * manipulado, base64 roto — porque un sobre ilegible es un dato hostil, no una excepcion.
 */
export async function descifrarSobre<T>(
  claveB64: string,
  sobre: SobreCifrado,
  contexto?: string,
): Promise<T | null> {
  const clave = await importarClave(claveB64, "decrypt");
  const iv = desdeBase64url(sobre.iv);
  const datos = desdeBase64url(sobre.datos);
  if (!clave || !iv || iv.length !== 12 || !datos) return null;

  try {
    const plano = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: iv as BufferSource, ...aadDe(contexto) },
      clave,
      datos as BufferSource,
    );
    return JSON.parse(new TextDecoder().decode(plano)) as T;
  } catch {
    return null;
  }
}

/** Identificador de vinculo: 16 bytes aleatorios en base64url. Inadivinable. */
export function generarVinculoId(): string {
  return aBase64url(crypto.getRandomValues(new Uint8Array(16)));
}

/** Etiqueta del HMAC: la fija ADR-107 (ver `CIRCULO_API` en el contrato). */
const ETIQUETA_ESCRITURA = "vecino-seguro:circulo:escritura:v1";

/**
 * Token que prueba que quien escribe en el buzon tiene la clave del vinculo (ADR-107):
 * base64url de HMAC-SHA256(clave, etiqueta). El servidor solo guarda su hash. Solo lo
 * pueden calcular los dos telefonos, y lo manda unicamente quien comparte.
 */
export async function tokenDeEscritura(claveB64: string): Promise<string> {
  const cruda = bytesDeClave(claveB64);
  if (!cruda) throw new Error("Clave de círculo inválida");

  const hmac = await crypto.subtle.importKey(
    "raw",
    cruda as BufferSource,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const firma = await crypto.subtle.sign(
    "HMAC",
    hmac,
    new TextEncoder().encode(ETIQUETA_ESCRITURA) as BufferSource,
  );
  return aBase64url(new Uint8Array(firma));
}
