import type { ReciboRegistro } from "./api/contrato";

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

/** Coordenada en grados decimales. Siempre truncada antes de salir del dispositivo. */
export interface Coordenada {
  lat: number;
  lng: number;
}

export type EstadoRecompensa = "pendiente_corroboracion" | "otorgada" | "rechazada";

export interface Recompensa {
  monto: number;
  simbolo: string;
  multiplicador: number;
  estado: EstadoRecompensa;
  /** Explicacion en lenguaje llano de por que ese monto. Se muestra al vecino. */
  motivo: string;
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
  mensaje: string;
}

export interface Reporte {
  id: string;
  categoria: IdCategoria;
  descripcion: string;
  /** Coordenada ya truncada a ~11 m. La exacta nunca se guarda ni se transmite. */
  coordenada: Coordenada;
  /** Celda de ~550 m usada por la politica anti-Sybil y por el contrato. */
  zonaId: string;
  /** Nombre legible de la zona, solo para la interfaz. */
  zonaNombre: string;
  creadoEn: number;
  autorSeudonimo: string;
  contentHash: string;
  evidencia: Evidencia | null;
  /** Comprobante de que el reporte quedo en el registro (ADR-105). */
  registro: ReciboRegistro;
  recompensa: Recompensa;
  /** Cuantos vecinos distintos del autor lo confirmaron. */
  corroboraciones: number;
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
