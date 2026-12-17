import type { ReciboRegistro, TipoEntradaRegistro } from "../api/contrato";
import { bytesAHex } from "../codificacion";

/**
 * Registro encadenado por hashes, version local (ADR-105).
 *
 * El servidor guarda cada hecho como una entrada cuyo hash incluye el de la anterior.
 * Aqui se hace lo mismo en el dispositivo para que el comprobante tenga la misma forma
 * y la pantalla no cambie cuando haya backend. Es simulado y lo dice: nadie mas puede
 * verificar esta cadena.
 */

/** Hash de la entrada anterior de la primera entrada. */
export const HASH_ANTERIOR_INICIAL = `0x${"0".repeat(64)}`;

/** Punta de la cadena local: la ultima entrada sellada. */
export interface CabezaRegistro {
  secuencia: number;
  hashEntrada: string;
}

export const CABEZA_INICIAL: CabezaRegistro = {
  secuencia: 0,
  hashEntrada: HASH_ANTERIOR_INICIAL,
};

export async function sha256Hex(texto: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texto));
  return `0x${bytesAHex(digest)}`;
}

/** Agrega una entrada despues de `cabeza` y devuelve su comprobante. */
export async function sellarEntrada(
  cabeza: CabezaRegistro,
  tipo: TipoEntradaRegistro,
  contentHash: string,
  registradoEn: number,
): Promise<ReciboRegistro> {
  const hashEntrada = await sha256Hex(
    `${cabeza.hashEntrada}|${tipo}|${contentHash}|${registradoEn}`,
  );
  return {
    secuencia: cabeza.secuencia + 1,
    hashEntrada,
    hashAnterior: cabeza.hashEntrada,
    registradoEn,
    simulado: true,
  };
}

export const cabezaDe = (recibo: ReciboRegistro): CabezaRegistro => ({
  secuencia: recibo.secuencia,
  hashEntrada: recibo.hashEntrada,
});
