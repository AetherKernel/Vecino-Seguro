import type { ReciboBreve, ReciboRegistro } from "./api/contrato";

/**
 * Modelo de dominio de Vecino Seguro.
 *
 * Estos tipos son el vocabulario compartido entre el frontend y el backend
 * (`src/lib/api/contrato.ts`, ADR-105). `contentHash` es la huella del contenido que el
 * servidor calcula y guarda en el registro encadenado. Cambiar un nombre aqui implica
 * hablar con quien mantiene el backend, no solo refactorizar.
 */

export type IdCategoria = "actividad_sospechosa" | "infraestructura" | "sismo_sentido";

export type DestinoEscalamiento = "serenazgo" | "policia" | "ambulancia";

/** Coordenada en grados decimales. La de un aviso se redondea antes de salir del dispositivo; la del Circulo, no. */
export interface Coordenada {
  lat: number;
  lng: number;
}

export interface Evidencia {
  /** CID de IPFS. En modo simulado se deriva del hash del archivo. */
  cid: string;
  /** Data URL reducida para mostrar en el mapa sin volver a descargar nada. */
  miniatura: string | null;
  bytes: number;
  simulado: boolean;
}

export interface Escalamiento {
  folio: string;
  destino: DestinoEscalamiento;
  creadoEn: number;
  simulado: boolean;
  /** El canal de la autoridad lo acepto. Ausente en avisos guardados antes de ADR-111. */
  aceptado?: boolean;
  mensaje: string;
}

export interface Reporte {
  id: string;
  categoria: IdCategoria;
  descripcion: string;
  /** Coordenada ya redondeada a ~110 m (ADR-115). La exacta nunca se guarda ni se transmite. */
  coordenada: Coordenada;
  /** Celda de ~550 m usada por la politica anti-Sybil y por el contrato. */
  zonaId: string;
  /** Nombre legible de la zona, solo para la interfaz. */
  zonaNombre: string;
  creadoEn: number;
  autorSeudonimo: string;
  contentHash: string;
  evidencia: Evidencia | null;
  /** Comprobante de que el reporte quedo en el registro (ADR-105). En la lista del servidor va sin hashes (ADR-170). */
  registro: ReciboBreve & Partial<ReciboRegistro>;
  /** Cuantos vecinos distintos del autor lo confirmaron. */
  corroboraciones: number;
  /** Oculto por denuncias (ADR-108): solo lo ve su autor, como "en revision". */
  oculto: boolean;
  /** El reporte es de quien mira la pantalla. Lo calcula quien lo entrega, no el cliente. */
  esMio: boolean;
  /** Quien mira la pantalla ya lo confirmo. */
  corroboradoPorMi: boolean;
  escalamiento: Escalamiento | null;
  /** Dato sembrado para que la red se vea activa en la demo. */
  esSemilla: boolean;
}

export interface Identidad {
  seudonimo: string;
  direccion: string;
  creadoEn: number;
  /**
   * true mientras la direccion sea un identificador de demostracion derivado en el
   * dispositivo. Nunca es una llave con la que firmar ni se muestra al vecino.
   */
  simulado: boolean;
}
