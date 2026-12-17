import { createHash, randomBytes } from "node:crypto";
import type { EntradaRegistro, TipoEntradaRegistro } from "../../../src/lib/api/contrato";

/**
 * Registro encadenado por hashes (ADR-105). Funciones puras: sin base de datos, sin reloj.
 *
 * Cada hecho (un reporte, una corroboracion, una supresion) agrega UNA entrada a una cadena
 * publica. La entrada no lleva datos personales ni coordenadas: solo un compromiso con sal.
 *
 * ## Codificacion canonica (version 1, fija: cambiarla rompe la verificacion de toda la cadena)
 *
 * Todo son bytes crudos; los hashes se muestran como `0x` + 64 hex en minusculas.
 *
 *   compromiso  = SHA-256( sal[32] || contenido[32] )
 *       sal       32 bytes aleatorios, guardados en la fila del reporte o de la corroboracion.
 *       contenido 32 bytes: el `contentHash` del reporte (reporte) o `contenidoCorroboracion`
 *                 (corroboracion). En la supresion no hay contenido: el compromiso es
 *                 SHA-256 de 32 bytes aleatorios que se descartan (nada que asociar).
 *
 *   hashEntrada = SHA-256( hashAnterior[32] || tipo[1] || compromiso[32] || registradoEn[8] )
 *       tipo          1 byte: reporte = 1, corroboracion = 2, supresion = 3.
 *       registradoEn  epoch ms como entero sin signo de 64 bits, big-endian.
 *
 *   La primera entrada (secuencia 1) usa hashAnterior = 0x + 64 ceros ({@link HASH_GENESIS}).
 *
 * Todos los campos miden lo mismo siempre (32, 1, 32, 8 bytes): no hay forma de mover bytes de
 * un campo a otro y obtener el mismo hash, asi que no hace falta separador ni prefijo de largo.
 *
 * ## Derecho de supresion
 * Al borrar un reporte o una corroboracion se borra su sal. Sin la sal, el compromiso no se puede
 * recalcular ni siquiera sabiendo el contenido, pero la entrada sigue en la cadena y
 * `verificarCadena` sigue dando verdadero: nada de lo que el hash cubre cambio.
 */

export const HASH_GENESIS = `0x${"0".repeat(64)}`;

const LARGO_SAL = 32;
const EXPRESION_HASH = /^0x[0-9a-f]{64}$/;

const CODIGO_TIPO: Record<TipoEntradaRegistro, number> = {
  reporte: 1,
  corroboracion: 2,
  supresion: 3,
};

export function esHash(valor: unknown): valor is string {
  return typeof valor === "string" && EXPRESION_HASH.test(valor);
}

function hashABytes(hash: string, nombre: string): Buffer {
  if (!esHash(hash)) throw new Error(`${nombre} no es un hash 0x + 64 hex en minusculas`);
  return Buffer.from(hash.slice(2), "hex");
}

function sha256(...partes: Uint8Array[]): string {
  const hash = createHash("sha256");
  for (const parte of partes) hash.update(parte);
  return `0x${hash.digest("hex")}`;
}

/** 32 bytes aleatorios para un compromiso. Es lo unico no determinista de este modulo. */
export function generarSal(): Buffer {
  return randomBytes(LARGO_SAL);
}

/** compromiso = SHA-256(sal || contenido). */
export function calcularCompromiso(sal: Uint8Array, contenidoHash: string): string {
  if (sal.length !== LARGO_SAL) throw new Error(`la sal debe medir ${LARGO_SAL} bytes`);
  return sha256(sal, hashABytes(contenidoHash, "contenido"));
}

/**
 * Contenido de una corroboracion: SHA-256 de un texto canonico que ata la corroboracion al
 * reporte, a quien la hizo y a cuando. Con la sal de la fila forma el compromiso.
 */
export function contenidoCorroboracion(
  contentHashReporte: string,
  corroborador: string,
  creadoEn: number,
): string {
  hashABytes(contentHashReporte, "contentHash del reporte");
  const texto = `corroboracion|${contentHashReporte}|${corroborador.toLowerCase()}|${Math.trunc(creadoEn)}`;
  return sha256(Buffer.from(texto, "utf8"));
}

/** Compromiso de una supresion: no apunta a nada, solo deja constancia de que ocurrio. */
export function compromisoDeSupresion(): string {
  return sha256(generarSal());
}

function bytesDeInstante(registradoEn: number): Buffer {
  if (!Number.isSafeInteger(registradoEn) || registradoEn < 0) {
    throw new Error("registradoEn debe ser un entero de epoch ms no negativo");
  }
  const bytes = Buffer.alloc(8);
  bytes.writeBigUInt64BE(BigInt(registradoEn));
  return bytes;
}

/** hashEntrada = SHA-256(hashAnterior || tipo || compromiso || registradoEn). */
export function calcularHashEntrada(
  hashAnterior: string,
  tipo: TipoEntradaRegistro,
  compromiso: string,
  registradoEn: number,
): string {
  const codigo = CODIGO_TIPO[tipo];
  if (codigo === undefined) throw new Error(`tipo de entrada desconocido: ${String(tipo)}`);
  return sha256(
    hashABytes(hashAnterior, "hashAnterior"),
    Buffer.from([codigo]),
    hashABytes(compromiso, "compromiso"),
    bytesDeInstante(registradoEn),
  );
}

/** Arma la siguiente entrada de la cadena a partir de la anterior (o de la genesis). */
export function construirEntrada(
  anterior: Pick<EntradaRegistro, "secuencia" | "hashEntrada"> | null,
  tipo: TipoEntradaRegistro,
  compromiso: string,
  registradoEn: number,
): EntradaRegistro {
  const hashAnterior = anterior?.hashEntrada ?? HASH_GENESIS;
  return {
    secuencia: (anterior?.secuencia ?? 0) + 1,
    tipo,
    compromiso,
    hashAnterior,
    hashEntrada: calcularHashEntrada(hashAnterior, tipo, compromiso, registradoEn),
    registradoEn,
  };
}

export interface ResultadoVerificacion {
  valida: boolean;
  /** Entradas revisadas antes de fallar (o todas si es valida). */
  revisadas: number;
  /** Secuencia de la primera entrada que no cuadra. */
  fallaEn?: number;
  motivo?: string;
}

export interface OpcionesVerificacion {
  /**
   * `hashEntrada` de la entrada inmediatamente anterior a la primera de la lista, para verificar
   * una pagina de la cadena que no empieza en 1. Si falta y la lista no empieza en la secuencia 1,
   * la primera entrada se toma como ancla: se comprueba el resto, no su enlace hacia atras.
   */
  hashAnteriorEsperado?: string;
}

/**
 * Recalcula la cadena de punta a punta. Debe recibir las entradas en orden de secuencia, sin
 * huecos. Detecta: entradas editadas o reordenadas, hashes mal formados, huecos, enlaces rotos y,
 * si la lista empieza en 1, una primera entrada que no parte de la genesis.
 */
export function verificarCadena(
  entradas: readonly EntradaRegistro[],
  opciones: OpcionesVerificacion = {},
): ResultadoVerificacion {
  let anterior: EntradaRegistro | null = null;
  let revisadas = 0;

  for (const entrada of entradas) {
    const falla = (motivo: string): ResultadoVerificacion => ({
      valida: false,
      revisadas,
      fallaEn: entrada.secuencia,
      motivo,
    });

    if (!Number.isSafeInteger(entrada.secuencia) || entrada.secuencia < 1) {
      return falla("secuencia invalida");
    }
    if (!esHash(entrada.compromiso) || !esHash(entrada.hashAnterior) || !esHash(entrada.hashEntrada)) {
      return falla("hash mal formado");
    }
    if (!(entrada.tipo in CODIGO_TIPO)) return falla("tipo desconocido");

    if (anterior) {
      if (entrada.secuencia !== anterior.secuencia + 1) return falla("hueco o desorden en la secuencia");
      if (entrada.hashAnterior !== anterior.hashEntrada) return falla("hashAnterior no coincide con la entrada previa");
    } else if (entrada.secuencia === 1) {
      if (entrada.hashAnterior !== HASH_GENESIS) return falla("la primera entrada no parte de la genesis");
    } else if (opciones.hashAnteriorEsperado !== undefined) {
      if (entrada.hashAnterior !== opciones.hashAnteriorEsperado) return falla("no enlaza con el ancla dada");
    }

    const esperado = calcularHashEntrada(
      entrada.hashAnterior,
      entrada.tipo,
      entrada.compromiso,
      entrada.registradoEn,
    );
    if (esperado !== entrada.hashEntrada) return falla("hashEntrada no coincide con su contenido");

    anterior = entrada;
    revisadas += 1;
  }

  return { valida: true, revisadas };
}
