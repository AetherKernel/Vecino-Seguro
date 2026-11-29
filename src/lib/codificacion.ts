/**
 * Codificaciones de bytes compartidas por el dominio: hexadecimal y base64url.
 *
 * Antes cada modulo traia su propia copia (hash.ts, identidad.ts, vinculo-identidad.ts,
 * circulo-cifrado.ts, circulo-vinculos.ts). Viven aqui para que un cambio de formato no
 * quede aplicado en un sitio y olvidado en otro. Funciones puras, sin dependencias:
 * funcionan igual en el navegador y en Node 22.
 */

/** Bytes a hexadecimal en minusculas, sin prefijo `0x`. */
export function bytesAHex(bytes: ArrayBuffer | Uint8Array): string {
  const vista = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  return Array.from(vista)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/** Bytes a base64url sin relleno (apto para URL, fragmento y QR). */
export function aBase64url(bytes: Uint8Array): string {
  let binario = "";
  for (const b of bytes) binario += String.fromCharCode(b);
  return btoa(binario).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** base64url (con o sin relleno) a bytes. Devuelve null si el texto no es base64 valido. */
export function desdeBase64url(texto: string): Uint8Array | null {
  try {
    const base64 = texto.replace(/-/g, "+").replace(/_/g, "/");
    const binario = atob(base64);
    const bytes = new Uint8Array(binario.length);
    for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i);
    return bytes;
  } catch {
    return null;
  }
}
