import type {
  CodigoErrorApi,
  CompletaDesdePorCategoria,
  Consentimiento,
  RespuestaMisDatos,
  SolicitudConsentimiento,
  SolicitudDenunciar,
  SolicitudPublicarReporte,
} from "../api/contrato";
import type { ModoRegistro } from "../config";
import type { Coordenada, Identidad, Reporte } from "../tipos";

/**
 * LA COSTURA CON EL REGISTRO (ADR-105).
 *
 * Todo lo que el vecino hace con los reportes (verlos, publicar, confirmar, denunciar,
 * borrar), su consentimiento y sus derechos ARCO pasan por esta interfaz. Hay dos
 * implementaciones:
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
  | "sin_conexion";

export interface FalloRegistro {
  ok: false;
  codigo: CodigoFalloRegistro;
  /** Texto en espanol, listo para mostrar al vecino. */
  mensaje: string;
  /** Epoch ms en que se puede reintentar (limites de frecuencia), o null. */
  proximoPermitidoEn: number | null;
  /** Se envio y no se sabe si el servidor lo hizo: no se puede decir que no salio (ADR-157). */
  sinRespuesta?: true;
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
  /**
   * Suelta lo que tenga en memoria: la próxima lectura vuelve al teléfono. Se llama después de
   * cambiar lo guardado por fuera del adaptador («Borrar mi cuenta»). Con servidor no hace falta.
   */
  olvidarMemoria?(): void;
  readonly id: ModoRegistro;
  /** true mientras no se este escribiendo en el servidor de verdad. */
  readonly simulado: boolean;
  /** Frase para el vecino que explica donde queda lo que publica. */
  readonly explicacion: string;

  /**
   * Reportes visibles para quien mira. `identidad` solo la usa la implementacion local
   * para decidir `esMio` y `corroboradoPorMi`: el servidor lo calcula con la sesion.
   *
   * `completaDesde`, solo con servidor: desde cuando no falta ningun aviso, o `null` si estan todos (ADR-170).
   * `completaDesdePorCategoria`: lo mismo para cada categoria recortada.
   */
  listarReportes(
    identidad: Identidad | null,
  ): Promise<
    ResultadoRegistro<{
      reportes: Reporte[];
      completaDesde?: number | null;
      completaDesdePorCategoria?: CompletaDesdePorCategoria;
    }>
  >;

  publicarReporte(
    solicitud: SolicitudRegistro,
    identidad: Identidad,
  ): Promise<ResultadoRegistro<{ reporte: Reporte; corroboro: string[] }>>;

  /**
   * ¿Es otra vez un envío que quedó sin respuesta? Pudo publicarse, así que lo decide el servidor y no la lista de este
   * teléfono, donde el aviso puede estar ya (ADR-157). Solo la implementación con servidor.
   */
  esReintento?(solicitud: Omit<SolicitudRegistro, "evidencia">, identidad: Identidad): boolean;

  /** Confirmar el reporte de otro exige estar a menos de 300 m del hecho (ADR-041). */
  corroborar(
    idReporte: string,
    ubicacion: Coordenada | null,
    identidad: Identidad,
  ): Promise<ResultadoRegistro<{ reporte: Reporte }>>;

  /** Borrado real, solo del autor. */
  borrarReporte(idReporte: string, identidad: Identidad): Promise<ResultadoRegistro<object>>;

  /** "Denunciar este aviso" (ADR-108): uno por persona y aviso, nunca el propio. */
  denunciar(
    idReporte: string,
    solicitud: SolicitudDenunciar,
    identidad: Identidad,
  ): Promise<ResultadoRegistro<{ oculto: boolean }>>;

  /** Lo que la persona acepto, o null si todavia nada (ADR-108). */
  consentimiento(
    identidad: Identidad,
  ): Promise<ResultadoRegistro<{ consentimiento: Consentimiento | null }>>;

  /** Acepta la version vigente o cambia las casillas opcionales. */
  guardarConsentimiento(
    solicitud: SolicitudConsentimiento,
    identidad: Identidad,
  ): Promise<ResultadoRegistro<{ consentimiento: Consentimiento }>>;

  /** Derecho de acceso: todo lo que se guarda de la persona. */
  misDatos(identidad: Identidad): Promise<ResultadoRegistro<{ datos: RespuestaMisDatos }>>;

  /** "Borrar mi cuenta" (ADR-108): borra de verdad todo lo anterior. */
  borrarMisDatos(
    identidad: Identidad,
  ): Promise<ResultadoRegistro<{ reportesBorrados: number; corroboracionesBorradas: number }>>;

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
