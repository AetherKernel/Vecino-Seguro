import type { CodigoCorroboracion, CodigoEvaluacion } from "../antisybil";
import type { Coordenada, IdCategoria, Recompensa } from "../tipos";

/**
 * Contrato de la API propia (ADR-105).
 *
 * Unica definicion de lo que viaja entre el navegador y el backend en contenedor
 * (`backend/`). El backend importa este archivo por ruta relativa: si un tipo cambia
 * aqui, `npm --prefix backend run typecheck` falla hasta que el servidor lo cumpla.
 * Solo tipos y constantes, sin dependencias de React, Next ni del navegador.
 *
 * Vercel reenvia `/api/...` (salvo `/api/auth/...`, que sigue en Auth.js) al backend,
 * asi que la cookie de sesion de Google llega igual que antes.
 *
 * Privacidad (Ley 29733): la API publica nunca devuelve la direccion pseudonima de un
 * autor ni la lista de quien corroboro. Devuelve el alias y conteos; si quien consulta
 * tiene sesion, ademas `esMio` y `corroboradoPorMi`, calculados en el servidor.
 */

/** Prefijo de todas las rutas del backend. */
export const PREFIJO_API = "/api";

/** Limites que el servidor aplica y el cliente conoce para validar antes de enviar. */
export const LIMITES_API = {
  /** Largo maximo de la descripcion de un reporte, en caracteres. */
  descripcionMax: 280,
  /** Largo maximo del nombre de zona elegido a mano (ADR-020). */
  zonaNombreMax: 80,
  /** Ventana maxima que devuelve el listado de reportes: 30 dias. */
  ventanaListadoMaxMs: 30 * 24 * 60 * 60 * 1000,
  /** Reportes maximos por pagina del listado. */
  listadoMax: 500,
  /** Entradas maximas por pagina del registro encadenado. */
  registroMax: 500,
} as const;

/* --- Errores ---------------------------------------------------------------------- */

export type CodigoErrorApi =
  | "no_autenticado"
  | "prohibido"
  | "no_encontrado"
  | "entrada_invalida"
  | "limite_tasa"
  | "error_interno"
  | Exclude<CodigoEvaluacion, "ok">
  | Exclude<CodigoCorroboracion, "ok">;

/** Toda respuesta de error del backend tiene esta forma, con el status HTTP que toque. */
export interface ErrorApi {
  ok: false;
  codigo: CodigoErrorApi;
  /** Texto en espanol, listo para mostrar al vecino. */
  mensaje: string;
  /** Epoch ms en que se puede reintentar (limites de frecuencia), o null. */
  proximoPermitidoEn: number | null;
}

/* --- Registro encadenado por hashes ---------------------------------------------- */

/**
 * Comprobante de que un hecho quedo en el registro encadenado. Reemplaza al recibo de
 * transaccion de Arbitrum (ADR-104). Los hashes son `0x` + 64 hex.
 */
export interface ReciboRegistro {
  /** Posicion en la cadena, desde 1. */
  secuencia: number;
  hashEntrada: string;
  /** Hash de la entrada anterior; la primera usa 0x000...0. */
  hashAnterior: string;
  /** Epoch ms del servidor. */
  registradoEn: number;
  /** true cuando lo emitio el adaptador local, sin backend. */
  simulado: boolean;
}

export type TipoEntradaRegistro = "reporte" | "corroboracion" | "supresion";

/**
 * Entrada publica del registro. No lleva datos personales ni coordenadas: solo un
 * compromiso con sal. Borrar un reporte borra su sal, y el compromiso deja de poder
 * asociarse a nada (derecho de supresion), sin romper la cadena.
 */
export interface EntradaRegistro {
  secuencia: number;
  tipo: TipoEntradaRegistro;
  compromiso: string;
  hashAnterior: string;
  hashEntrada: string;
  registradoEn: number;
}

/* --- Reportes --------------------------------------------------------------------- */

/** Reporte tal como lo devuelve la API. La coordenada ya viene truncada (~11 m). */
export interface ReportePublico {
  id: string;
  categoria: IdCategoria;
  descripcion: string;
  coordenada: Coordenada;
  zonaId: string;
  zonaNombre: string;
  /** Epoch ms del servidor, no del telefono. */
  creadoEn: number;
  autorSeudonimo: string;
  contentHash: string;
  evidenciaCid: string | null;
  /** Cuantos vecinos distintos del autor lo corroboraron. */
  corroboraciones: number;
  /** Recompensa simulada (ADR-054), calculada con la politica de `antisybil.ts`. */
  recompensa: Recompensa;
  registro: ReciboRegistro;
  /** Solo con sesion: el reporte es de quien consulta. Sin sesion, false. */
  esMio: boolean;
  /** Solo con sesion: quien consulta ya lo corroboro. Sin sesion, false. */
  corroboradoPorMi: boolean;
}

/** GET /api/reportes?desde=<epoch ms>&limite=<n> — publico, sin sesion. */
export interface RespuestaListarReportes {
  ok: true;
  reportes: ReportePublico[];
}

/**
 * POST /api/reportes — exige sesion. El servidor deriva el autor de la sesion, vuelve a
 * truncar la coordenada, calcula zona, hora, `contentHash` y aplica la politica
 * anti-Sybil con los reportes que ya tiene. El cliente no elige nada de eso.
 */
export interface SolicitudPublicarReporte {
  categoria: IdCategoria;
  descripcion: string;
  coordenada: Coordenada;
  /** Distrito elegido a mano (ADR-020): solo cambia la etiqueta, nunca `zonaId`. */
  zonaNombreManual: string | null;
  /** Evidencia ya subida a IPFS desde el telefono; el servidor no recibe la foto. */
  evidencia: { cid: string; bytes: number } | null;
}

export interface RespuestaPublicarReporte {
  ok: true;
  reporte: ReportePublico;
  /** Ids de reportes previos que este reporte corroboro automaticamente. */
  corroboro: string[];
}

/** POST /api/reportes/:id/corroboraciones — exige sesion (ADR-041: 300 m). */
export interface SolicitudCorroborar {
  /** Ubicacion actual de quien corrobora; null si el navegador no la dio. */
  ubicacion: Coordenada | null;
}

export interface RespuestaCorroborar {
  ok: true;
  reporte: ReportePublico;
}

/** DELETE /api/reportes/:id — exige sesion y ser el autor. Borrado real. */
export interface RespuestaBorrar {
  ok: true;
}

/* --- Derechos ARCO (Ley 29733) ---------------------------------------------------- */

/** GET /api/mis-datos — exige sesion: todo lo que el servidor guarda de quien consulta. */
export interface RespuestaMisDatos {
  ok: true;
  autorSeudonimo: string;
  reportes: ReportePublico[];
  corroboraciones: Array<{ reporteId: string; creadoEn: number }>;
}

/** DELETE /api/mis-datos — exige sesion: borra todo lo anterior de verdad. */
export interface RespuestaBorrarMisDatos {
  ok: true;
  reportesBorrados: number;
  corroboracionesBorradas: number;
}

/* --- Registro publico ------------------------------------------------------------- */

/** GET /api/registro?desde=<secuencia>&limite=<n> — publico. */
export interface RespuestaRegistro {
  ok: true;
  entradas: EntradaRegistro[];
  /** Ultima secuencia existente, para saber si hay mas. */
  cabeza: number;
}

/* --- Salud ------------------------------------------------------------------------ */

/** GET /api/salud — para Cloud Run y docker compose. */
export interface RespuestaSalud {
  ok: boolean;
  baseDeDatos: boolean;
  version: string;
}

/* --- Circulo de cuidado (ADR-046, ADR-107) ----------------------------------------- */

export const CIRCULO_API = {
  /** Plazo maximo de una invitacion sin aceptar: 24 h (cierra R-05). */
  invitacionTtlMaxMs: 24 * 60 * 60 * 1000,
  /**
   * Cabecera con el token de escritura de quien comparte: base64url de
   * HMAC-SHA256(clave del vinculo, "vecino-seguro:circulo:escritura:v1"). Solo lo puede
   * calcular quien tiene la clave, que viaja en el fragmento del enlace (cierra R-03).
   */
  cabeceraEscritura: "x-vecino-escritura",
  ttlMinSegundos: 60,
  ttlMaxSegundos: 900,
  maxBytesSobre: 4096,
} as const;

/** POST /api/circulo/:vinculoId/invitacion — exige sesion; lo llama quien observa. */
export interface SolicitudRegistrarInvitacion {
  /** Epoch ms; como maximo `ahora + invitacionTtlMaxMs`. */
  expiraEn: number;
}

/** PUT /api/circulo/:vinculoId — exige sesion y la cabecera de escritura. */
export interface SolicitudPublicarSobre {
  iv: string;
  datos: string;
  ttlSegundos: number;
}

/** GET /api/circulo/:vinculoId — exige sesion. */
export interface RespuestaLeerSobre {
  ok: true;
  sobre: { iv: string; datos: string } | null;
  /** true cuando quien compartia lo corto; dura mas que el sobre (cierra R-04). */
  revocado: boolean;
  /** Siempre false con Postgres; se conserva por compatibilidad con el cliente. */
  efimero: false;
}

/*
 * DELETE /api/circulo/:vinculoId — exige sesion y la cabecera de escritura: revoca.
 *
 * Rutas que se mudan tal cual desde Next.js (mismo cuerpo y misma respuesta que hoy):
 *   GET  /api/sismos
 *   POST /api/escalamiento
 */
