/**
 * Origen del servidor del mapa base (ADR-119). Lo comparten la app (src/lib/mapa/estilo.ts),
 * la CSP (next.config.ts) y el preflight, para que los tres lean exactamente lo mismo.
 *
 * Solo se acepta un origen `https` limpio: sin ruta, sin parámetros, sin fragmento y sin
 * usuario ni contraseña. Cualquier otra cosa (incluida una URL con comodines o una lista) se
 * ignora y se usa el valor por defecto, así que una variable mal escrita nunca abre la CSP a
 * un origen inesperado.
 */

/** OpenFreeMap: sin clave de acceso, con atribución obligatoria. */
export const ORIGEN_MAPA_POR_DEFECTO = "https://tiles.openfreemap.org";

/** Devuelve el origen `https://host[:puerto]` o `null` si el valor no es un origen limpio. */
export function origenLimpio(valor) {
  if (typeof valor !== "string") return null;
  const texto = valor.trim();
  if (texto === "" || /[\s*,;'"<>\\]/.test(texto)) return null;
  let url;
  try {
    url = new URL(texto);
  } catch {
    return null;
  }
  if (url.protocol !== "https:") return null;
  if (url.username || url.password || url.search || url.hash) return null;
  // Se tolera "https://host" y "https://host/" y nada más.
  if (url.pathname !== "/") return null;
  if (!url.hostname || !/^[a-z0-9.-]+$/.test(url.hostname)) return null;
  return url.origin;
}

/** El origen de la variable pública, o el de OpenFreeMap si falta o no es válido. */
export function origenMapaBase(valor) {
  return origenLimpio(valor) ?? ORIGEN_MAPA_POR_DEFECTO;
}
