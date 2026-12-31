import type { CodigoCorroboracion, CodigoEvaluacion } from "../antisybil";
import type { Coordenada, IdCategoria } from "../tipos";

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
  /** Reportes maximos de cada categoria en el listado (ADR-170). */
  listadoMax: 500,
  /** Entradas maximas por pagina del registro encadenado. */
  registroMax: 500,
} as const;

/* --- IP real detras de Cloudflare (ADR-132) ------------------------------------------ */

/**
 * Como Vercel le dice al backend la IP de quien llama. El backend solo cree en `cabeceraIp` si
 * `cabeceraSecreto` trae el valor de PROXY_SECRET, que conocen los dos servidores y nadie mas.
 */
export const PROXY_API = {
  cabeceraIp: "x-vecino-ip",
  cabeceraSecreto: "x-vecino-proxy",
} as const;

/** PROXY_SECRET sirve si tiene al menos 32 caracteres ASCII sin espacios (viaja en una cabecera). */
export const esSecretoDeProxy = (valor: string): boolean => /^[\x21-\x7e]{32,256}$/.test(valor);

/* --- Errores ---------------------------------------------------------------------- */

export type CodigoErrorApi =
  | "no_autenticado"
  | "prohibido"
  | "no_encontrado"
  | "entrada_invalida"
  | "limite_tasa"
  | "error_interno"
  /** La base no da abasto (ADR-153): nada se guardo y se puede reintentar en un momento. */
  | "servicio_ocupado"
  /** Falta aceptar la version vigente de los terminos (ADR-108). */
  | "sin_consentimiento"
  /** Ya denunciaste ese reporte, o es tuyo. */
  | "denuncia_repetida"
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
  /**
   * Solo al escribir en el buzon del circulo (ADR-162): por que ese vinculo ya no admite envios. El codigo
   * «prohibido» no basta para saberlo. Un cliente anterior lo ignora.
   */
  motivo?: MotivoVinculoInutil;
}

/** Con cualquiera de estos, reintentar no sirve: hace falta un codigo nuevo. */
export const MOTIVOS_VINCULO_INUTIL = ["invitacion_vencida", "token_invalido", "revocado"] as const;
export type MotivoVinculoInutil = (typeof MOTIVOS_VINCULO_INUTIL)[number];

/* --- Registro encadenado por hashes ---------------------------------------------- */

/**
 * Comprobante de que un hecho quedo en el registro encadenado. Reemplaza al recibo de
 * transaccion en una cadena publica (ADR-104). Los hashes son `0x` + 64 hex.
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

/** El comprobante sin sus hashes: lo que lleva cada reporte de una lista. */
export type ReciboBreve = Omit<ReciboRegistro, "hashEntrada" | "hashAnterior">;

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

/** Reporte tal como lo devuelve la API. La coordenada ya viene redondeada (~110 m). */
export interface ReportePublico {
  id: string;
  categoria: IdCategoria;
  /** "" si quien reporto no escribio nada: el texto es opcional (ADR-011). */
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
  /**
   * true si se oculto por denuncias (ADR-108). Solo lo ve su autor, con la marca
   * "en revision"; el listado publico no devuelve reportes ocultos.
   */
  oculto: boolean;
  registro: ReciboRegistro;
  /** Solo con sesion: el reporte es de quien consulta. Sin sesion, false. */
  esMio: boolean;
  /** Solo con sesion: quien consulta ya lo corroboro. Sin sesion, false. */
  corroboradoPorMi: boolean;
}

/** Un reporte dentro de la lista: sin los dos hashes, que ninguna pantalla muestra y siguen en /api/registro (ADR-170). */
export interface ReporteDeLista extends Omit<ReportePublico, "registro"> {
  registro: ReciboBreve;
}

/**
 * GET /api/reportes?desde=<epoch ms>&limite=<n> — publico, sin sesion. Trae los `limite` mas nuevos de cada categoria
 * (ADR-170), todos juntos y del mas nuevo al mas viejo. La lista puede tener hasta 2 s (ADR-155);
 * con `reciente=1`, y sesion, se lee de nuevo: lo pide quien acaba de cambiar algo.
 *
 * `version` es la huella de `reportes` tal como los ve quien pregunta (ADR-164). Si la app la manda de vuelta en
 * `&version=` y la lista sigue igual, recibe `RespuestaListaSinCambios`. Va en la direccion y no en If-None-Match
 * porque Vercel puede quitar esa cabecera antes de llamar a la API.
 */
export interface RespuestaListarReportes {
  ok: true;
  version: string;
  reportes: ReporteDeLista[];
  /**
   * Si alguna categoria tiene mas avisos de los que caben, epoch ms desde el que no falta ninguno de ninguna. `null` si
   * estan todos los pedidos. No viene si el servidor es anterior.
   */
  completaDesde?: number | null;
  /**
   * Solo las categorias recortadas, cada una con el epoch ms desde el que no le falta ninguno: las que no salen estan
   * enteras. No viene si el servidor es anterior; entonces vale `completaDesde` para todas.
   */
  completaDesdePorCategoria?: CompletaDesdePorCategoria;
}

export type CompletaDesdePorCategoria = Partial<Record<IdCategoria, number>>;

/** Solo la recibe quien mando `version`: una app anterior no la manda y sigue recibiendo la lista entera. */
export interface RespuestaListaSinCambios {
  ok: true;
  sinCambios: true;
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

/**
 * Cabecera opcional de POST /api/reportes (ADR-157): un texto al azar que identifica el envio, el mismo en cada
 * reintento. Si ese envio de esa persona ya se guardo, el servidor responde 200 con el aviso publicado y no crea otro.
 * Va en una cabecera y no en el cuerpo para que un servidor anterior la ignore en vez de rechazar el aviso.
 */
export const CABECERA_ENVIO = "idempotency-key";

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

/**
 * GET /api/mis-datos — exige sesion: todo lo que el servidor guarda de quien consulta,
 * en JSON (acceso y portabilidad, arts. 69 y 76 del D.S. 016-2024-JUS).
 */
export interface RespuestaMisDatos {
  ok: true;
  autorSeudonimo: string;
  reportes: ReportePublico[];
  corroboraciones: Array<{ reporteId: string; creadoEn: number }>;
  denuncias: Array<{
    reporteId: string;
    motivo: MotivoDenuncia;
    detalle: string | null;
    creadoEn: number;
  }>;
  consentimiento: Consentimiento | null;
}

/**
 * DELETE /api/mis-datos — exige sesion: es "Borrar mi cuenta" (ADR-108). Borra de verdad
 * reportes, corroboraciones, denuncias y consentimiento. El servidor no guarda nada mas
 * de la persona: la cuenta de Google vive en Google y la sesion es una cookie.
 */
export interface RespuestaBorrarMisDatos {
  ok: true;
  reportesBorrados: number;
  corroboracionesBorradas: number;
}

/* --- Consentimiento (ADR-108, Parte D de la Politica de Privacidad v0.2) ---------- */

/**
 * Version de los Terminos y la Politica que se acepta. Cambiarla obliga a todos a volver
 * a aceptar antes de publicar, corroborar o denunciar.
 *
 * Mientras el abogado no apruebe el texto, el valor empieza por "borrador-": la prueba
 * guardada dice que se acepto un borrador, no un texto final. El dia que se publique la
 * version aprobada en la URL fija del dominio, se reemplaza por su identificador (por
 * ejemplo "2027-01-15") en un commit que cite la publicacion. Es una constante y no una
 * variable de entorno a proposito: frontend y backend la leen de aqui y no pueden diferir.
 */
export const VERSION_TERMINOS = "borrador-v0.3";

export interface Consentimiento {
  versionTerminos: string;
  /** Epoch ms del servidor en que se acepto esa version. */
  aceptadoEn: number;
  /** Opcional, desmarcada por defecto: notificaciones de sismos y de la zona. */
  notificaciones: boolean;
  /** Opcional, desmarcada por defecto: novedades por correo. */
  correoNovedades: boolean;
}

/** GET /api/consentimiento — exige sesion. */
export interface RespuestaConsentimiento {
  ok: true;
  consentimiento: Consentimiento | null;
  versionVigente: string;
}

/**
 * PUT /api/consentimiento — exige sesion. `versionTerminos` debe ser la vigente; el
 * servidor fija `aceptadoEn`. Sirve tambien para cambiar las opcionales (revocacion).
 */
export interface SolicitudConsentimiento {
  versionTerminos: string;
  notificaciones: boolean;
  correoNovedades: boolean;
}

/* --- Denuncias y moderacion (ADR-108) --------------------------------------------- */

export const MOTIVOS_DENUNCIA = [
  "falso_o_enganoso",
  "datos_personales",
  "ofensivo_o_violento",
  "spam",
  "otro",
] as const;

export type MotivoDenuncia = (typeof MOTIVOS_DENUNCIA)[number];

export const MODERACION_API = {
  /** Denunciantes distintos que ocultan un reporte hasta que el equipo lo revise. */
  umbralOcultar: 3,
  detalleMax: 280,
} as const;

/**
 * POST /api/reportes/:id/denuncias — exige sesion y consentimiento. Una por persona y
 * reporte; no se puede denunciar el propio.
 */
export interface SolicitudDenunciar {
  motivo: MotivoDenuncia;
  detalle: string | null;
}

export interface RespuestaDenunciar {
  ok: true;
  /** true si con esta denuncia el reporte quedo oculto. */
  oculto: boolean;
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
