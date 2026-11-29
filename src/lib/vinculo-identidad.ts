import { cifrarSobre, generarClave, type SobreCifrado } from "./circulo-cifrado";

/**
 * Vinculo wallet<->identidad para IdentityEscrow.sol (ADR-052).
 *
 * El contrato nunca ve la identidad en claro: solo un bytes32. Ese hash sale de cifrar
 * el contenido con una clave AES-128-GCM nueva (circulo-cifrado.ts, ya usado en el
 * circulo de cuidado) y hashear el sobre resultante con SHA-256, mismo patron que
 * calcularContentHash en hash.ts.
 *
 * Limite declarado (no oculto): la clave de descifrado queda en este dispositivo, no
 * en un tercero acreditado. Es un compromiso criptografico real on-chain, pero la
 * custodia sigue siendo de demostracion.
 */

const CLAVE_PREFIJO = "vecino-seguro:vinculo-identidad:v1:";

/** Comprobante de la escritura en IdentityEscrow, para mostrarlo tras recargar la pagina. */
export interface ReciboVinculo {
  txHash: string;
  urlExplorador: string;
  simulado: boolean;
  chainId: number;
}

export interface VinculoIdentidad {
  hash: string;
  sobre: SobreCifrado;
  claveB64: string;
  creadoEn: number;
  recibo?: ReciboVinculo;
}

function aHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/** Cifra `contenido` y devuelve el bytes32 que espera bindIdentity(), mas el sobre y su clave. */
export async function construirVinculo(
  contenido: unknown,
): Promise<Omit<VinculoIdentidad, "creadoEn">> {
  const claveB64 = await generarClave();
  const sobre = await cifrarSobre(claveB64, contenido);
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(`${sobre.iv}:${sobre.datos}`),
  );
  return { hash: `0x${aHex(digest)}`, sobre, claveB64 };
}

function esVinculo(valor: unknown): valor is VinculoIdentidad {
  if (typeof valor !== "object" || valor === null) return false;
  const v = valor as Record<string, unknown>;
  return (
    typeof v.hash === "string" &&
    typeof v.claveB64 === "string" &&
    typeof v.creadoEn === "number" &&
    typeof v.sobre === "object" &&
    v.sobre !== null
  );
}

/** Guarda el vinculo en este dispositivo. Solo cliente; falla en silencio en modo privado. */
export function guardarVinculoLocal(direccion: string, vinculo: VinculoIdentidad): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(`${CLAVE_PREFIJO}${direccion.toLowerCase()}`, JSON.stringify(vinculo));
  } catch {
    // Modo privado sin almacenamiento: el vinculo dura lo que la sesion.
  }
}

/** Recupera el vinculo guardado en este dispositivo, si existe. Solo cliente. */
export function cargarVinculoLocal(direccion: string): VinculoIdentidad | null {
  if (typeof window === "undefined") return null;
  try {
    const guardado = window.localStorage.getItem(`${CLAVE_PREFIJO}${direccion.toLowerCase()}`);
    if (!guardado) return null;
    const parseado: unknown = JSON.parse(guardado);
    return esVinculo(parseado) ? parseado : null;
  } catch {
    return null;
  }
}
