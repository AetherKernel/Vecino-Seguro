import {
  LIMITES_API,
  MODERACION_API,
  MOTIVOS_DENUNCIA,
  VERSION_TERMINOS,
  type MotivoDenuncia,
  type SolicitudConsentimiento,
  type SolicitudCorroborar,
  type SolicitudDenunciar,
  type SolicitudPublicarReporte,
  type SolicitudRegistrarInvitacion,
} from "../../../src/lib/api/contrato";
import type { Coordenada, IdCategoria } from "../../../src/lib/tipos";
import { ErrorHttp } from "./errores";

/**
 * Validacion estricta de lo que llega por la red. Nada de lo que escribe el cliente se
 * acepta sin pasar por aqui; los campos desconocidos se rechazan en vez de ignorarse.
 */

const CATEGORIAS: ReadonlySet<string> = new Set<IdCategoria>([
  "actividad_sospechosa",
  "infraestructura",
  "sismo_sentido",
]);

const CID_VALIDO = /^[A-Za-z0-9]{8,128}$/;
export const ID_REPORTE_VALIDO = /^[A-Za-z0-9_-]{1,64}$/;
export const VINCULO_VALIDO = /^[A-Za-z0-9_-]{16,64}$/;
export const B64URL = /^[A-Za-z0-9_-]+$/;
const ENVIO_VALIDO = /^[A-Za-z0-9_-]{16,64}$/;

/** Una evidencia es una foto reducida: 10 MB ya es otra cosa. */
const EVIDENCIA_BYTES_MAX = 10 * 1024 * 1024;

function invalida(mensaje: string): never {
  throw new ErrorHttp("entrada_invalida", mensaje);
}

function esObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === "object" && valor !== null && !Array.isArray(valor);
}

function soloClaves(objeto: Record<string, unknown>, permitidas: readonly string[], donde: string): void {
  for (const clave of Object.keys(objeto)) {
    if (!permitidas.includes(clave)) invalida(`Campo desconocido en ${donde}: ${clave}.`);
  }
}

export function validarCoordenada(valor: unknown, donde: string): Coordenada {
  if (!esObjeto(valor)) return invalida(`${donde} debe ser {lat, lng}.`);
  soloClaves(valor, ["lat", "lng"], donde);
  const { lat, lng } = valor;
  if (typeof lat !== "number" || !Number.isFinite(lat) || lat < -90 || lat > 90) {
    return invalida(`${donde}.lat fuera de rango.`);
  }
  if (typeof lng !== "number" || !Number.isFinite(lng) || lng < -180 || lng > 180) {
    return invalida(`${donde}.lng fuera de rango.`);
  }
  return { lat, lng };
}

/** Caracteres de control (salvo salto de linea y tabulacion) no tienen sitio en un reporte. */
function sinControl(texto: string): boolean {
  // eslint-disable-next-line no-control-regex
  return !/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(texto);
}

/** El identificador del envio (ADR-157), o null si no vino. */
export function validarEnvio(cabecera: string | undefined): string | null {
  if (cabecera === undefined) return null;
  return ENVIO_VALIDO.test(cabecera) ? cabecera : invalida("Identificador de envío inválido.");
}

export function validarSolicitudPublicar(cuerpo: unknown): SolicitudPublicarReporte {
  if (!esObjeto(cuerpo)) return invalida("El cuerpo debe ser un objeto JSON.");
  soloClaves(cuerpo, ["categoria", "descripcion", "coordenada", "zonaNombreManual", "evidencia"], "el reporte");

  const { categoria, descripcion, zonaNombreManual, evidencia } = cuerpo;

  if (typeof categoria !== "string" || !CATEGORIAS.has(categoria)) {
    return invalida("Categoría desconocida.");
  }

  // El campo va siempre, pero puede ir vacio: el texto es opcional (ADR-011).
  if (typeof descripcion !== "string") return invalida("La descripción debe ser texto.");
  const texto = descripcion.trim();
  if (texto.length > LIMITES_API.descripcionMax) {
    return invalida(`La descripción admite hasta ${LIMITES_API.descripcionMax.toString()} caracteres.`);
  }
  if (!sinControl(texto)) return invalida("La descripción tiene caracteres no permitidos.");

  const coordenada = validarCoordenada(cuerpo.coordenada, "coordenada");

  let zona: string | null = null;
  if (zonaNombreManual !== null && zonaNombreManual !== undefined) {
    if (typeof zonaNombreManual !== "string") return invalida("zonaNombreManual debe ser texto o null.");
    const nombre = zonaNombreManual.trim();
    if (nombre.length > LIMITES_API.zonaNombreMax) {
      return invalida(`El nombre de zona admite hasta ${LIMITES_API.zonaNombreMax.toString()} caracteres.`);
    }
    if (!sinControl(nombre)) return invalida("El nombre de zona tiene caracteres no permitidos.");
    zona = nombre.length > 0 ? nombre : null;
  }

  let ev: SolicitudPublicarReporte["evidencia"] = null;
  if (evidencia !== null && evidencia !== undefined) {
    if (!esObjeto(evidencia)) return invalida("evidencia debe ser {cid, bytes} o null.");
    soloClaves(evidencia, ["cid", "bytes"], "evidencia");
    const { cid, bytes } = evidencia;
    if (typeof cid !== "string" || !CID_VALIDO.test(cid)) return invalida("CID de evidencia inválido.");
    if (typeof bytes !== "number" || !Number.isInteger(bytes) || bytes < 1 || bytes > EVIDENCIA_BYTES_MAX) {
      return invalida("Tamaño de evidencia inválido.");
    }
    ev = { cid, bytes };
  }

  return {
    categoria: categoria as IdCategoria,
    descripcion: texto,
    coordenada,
    zonaNombreManual: zona,
    evidencia: ev,
  };
}

export function validarSolicitudCorroborar(cuerpo: unknown): SolicitudCorroborar {
  if (!esObjeto(cuerpo)) return invalida("El cuerpo debe ser un objeto JSON.");
  soloClaves(cuerpo, ["ubicacion"], "la corroboracion");
  const { ubicacion } = cuerpo;
  if (ubicacion === null || ubicacion === undefined) return { ubicacion: null };
  return { ubicacion: validarCoordenada(ubicacion, "ubicacion") };
}

export function validarSolicitudInvitacion(cuerpo: unknown): SolicitudRegistrarInvitacion {
  if (!esObjeto(cuerpo)) return invalida("El cuerpo debe ser un objeto JSON.");
  soloClaves(cuerpo, ["expiraEn"], "la invitación");
  const { expiraEn } = cuerpo;
  if (typeof expiraEn !== "number" || !Number.isSafeInteger(expiraEn)) {
    return invalida("expiraEn debe ser un instante en milisegundos.");
  }
  return { expiraEn };
}

export function validarSolicitudConsentimiento(cuerpo: unknown): SolicitudConsentimiento {
  if (!esObjeto(cuerpo)) return invalida("El cuerpo debe ser un objeto JSON.");
  soloClaves(cuerpo, ["versionTerminos", "notificaciones", "correoNovedades"], "el consentimiento");
  const { versionTerminos, notificaciones, correoNovedades } = cuerpo;
  if (versionTerminos !== VERSION_TERMINOS) {
    return invalida("Esa no es la versión vigente de los Términos. Actualiza la app e intenta de nuevo.");
  }
  if (typeof notificaciones !== "boolean" || typeof correoNovedades !== "boolean") {
    return invalida("notificaciones y correoNovedades deben ser verdadero o falso.");
  }
  return { versionTerminos, notificaciones, correoNovedades };
}

export function validarSolicitudDenunciar(cuerpo: unknown): SolicitudDenunciar {
  if (!esObjeto(cuerpo)) return invalida("El cuerpo debe ser un objeto JSON.");
  soloClaves(cuerpo, ["motivo", "detalle"], "la denuncia");
  const { motivo, detalle } = cuerpo;
  if (typeof motivo !== "string" || !(MOTIVOS_DENUNCIA as readonly string[]).includes(motivo)) {
    return invalida("Motivo de denuncia desconocido.");
  }

  let texto: string | null = null;
  if (detalle !== null && detalle !== undefined) {
    if (typeof detalle !== "string") return invalida("detalle debe ser texto o null.");
    const limpio = detalle.trim();
    if (limpio.length > MODERACION_API.detalleMax) {
      return invalida(`El detalle admite hasta ${MODERACION_API.detalleMax.toString()} caracteres.`);
    }
    if (!sinControl(limpio)) return invalida("El detalle tiene caracteres no permitidos.");
    texto = limpio.length > 0 ? limpio : null;
  }

  return { motivo: motivo as MotivoDenuncia, detalle: texto };
}

/** Entero opcional de la query, con valor por defecto y tope. */
export function enteroDeQuery(
  crudo: string | undefined,
  nombre: string,
  { porDefecto, minimo, maximo }: { porDefecto: number; minimo: number; maximo: number },
): number {
  if (crudo === undefined || crudo === "") return porDefecto;
  if (!/^\d{1,16}$/.test(crudo)) return invalida(`${nombre} debe ser un entero.`);
  const n = Number(crudo);
  if (!Number.isSafeInteger(n)) return invalida(`${nombre} debe ser un entero.`);
  return Math.min(maximo, Math.max(minimo, n));
}
