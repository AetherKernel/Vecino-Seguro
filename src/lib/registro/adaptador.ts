import type {
  CodigoErrorApi,
  RespuestaMisDatos,
  SolicitudPublicarReporte,
} from "../api/contrato";
import type { ModoRegistro } from "../config";
import type { Coordenada, Identidad, Reporte } from "../tipos";

/**
 * LA COSTURA CON EL REGISTRO (ADR-105).
 *
 * Todo lo que el vecino hace con los reportes (verlos, publicar, confirmar, borrar y
 * ejercer sus derechos ARCO) pasa por esta interfaz. Hay dos implementaciones:
 *
 *  - `api`: habla con el backend propio por `/api/...` con los tipos de
 *    `src/lib/api/contrato.ts`. Los reportes se comparten entre telefonos.
 *  - `simulado`: todo queda en este dispositivo. Sirve para desarrollar y para la demo
 *    sin servidor; el recibo lleva `simulado: true` y la interfaz lo etiqueta.
 *
 * Ninguna pantalla importa una implementacion concreta: todas llaman a
 * `obtenerAdaptadorDeRegistro()`.
 */

export type { ModoRegistro };

/** Codigos de fallo: los del servidor mas los que solo existen en el cliente. */
export type CodigoFalloRegistro =
  | CodigoErrorApi
  /** El navegador no pudo hablar con el servidor (sin red, caido o sin responder). */
  | "sin_conexion"
  /** Esta implementacion no ofrece la funcion (por ejemplo, ARCO en modo simulado). */
  | "no_disponible";

export interface FalloRegistro {
  ok: false;
  codigo: CodigoFalloRegistro;
  /** Texto en espanol, listo para mostrar al vecino. */
  mensaje: string;
  /** Epoch ms en que se puede reintentar (limites de frecuencia), o null. */
  proximoPermitidoEn: number | null;
}

export type ResultadoRegistro<T> = ({ ok: true } & T) | FalloRegistro;

/**
 * Lo que se envia al publicar. Es la solicitud del contrato mas la miniatura, que solo
 * le sirve a la implementacion local: el servidor no recibe la foto.
 */
export interface SolicitudRegistro extends SolicitudPublicarReporte {
  miniatura?: string | null;
}

export interface AdaptadorRegistro {
  readonly id: ModoRegistro;
  /** true mientras no se este escribiendo en el servidor de verdad. */
  readonly simulado: boolean;
  /** Frase para el vecino que explica donde queda lo que publica. */
  readonly explicacion: string;
  /** Hay un servidor que puede entregar y borrar todos los datos de la persona. */
  readonly ofreceDerechosArco: boolean;

  /**
   * Reportes visibles para quien mira. `identidad` solo la usa la implementacion local
   * para decidir `esMio` y `corroboradoPorMi`: el servidor lo calcula con la sesion.
   */
  listarReportes(identidad: Identidad | null): Promise<ResultadoRegistro<{ reportes: Reporte[] }>>;

  publicarReporte(
    solicitud: SolicitudRegistro,
    identidad: Identidad,
  ): Promise<ResultadoRegistro<{ reporte: Reporte; corroboro: string[] }>>;

  /** Confirmar el reporte de otro exige estar a menos de 300 m del hecho (ADR-041). */
  corroborar(
    idReporte: string,
    ubicacion: Coordenada | null,
    identidad: Identidad,
  ): Promise<ResultadoRegistro<{ reporte: Reporte }>>;

  /** Borrado real, solo del autor. */
  borrarReporte(idReporte: string, identidad: Identidad): Promise<ResultadoRegistro<object>>;

  /** Derecho de acceso: todo lo que el servidor guarda de la persona. */
  misDatos(): Promise<ResultadoRegistro<{ datos: RespuestaMisDatos }>>;

  /** Derecho de supresion: borra de verdad todo lo anterior. */
  borrarMisDatos(): Promise<
    ResultadoRegistro<{ reportesBorrados: number; corroboracionesBorradas: number }>
  >;

  /**
   * Solo la implementacion local: vuelve a dejar el dispositivo como recien instalado
   * (con la red de ejemplo si los datos de demo estan encendidos, ADR-040).
   */
  reiniciarDemo?(): Promise<void>;
}

/** Atajo para construir un fallo con la misma forma en todas las implementaciones. */
export function fallo(
  codigo: CodigoFalloRegistro,
  mensaje: string,
  proximoPermitidoEn: number | null = null,
): FalloRegistro {
  return { ok: false, codigo, mensaje, proximoPermitidoEn };
}
