import { CIRCULO_API, MOTIVOS_VINCULO_INUTIL, type MotivoVinculoInutil } from "./api/contrato";
import { esClaveDeCirculo } from "./circulo-cifrado";
import { aBase64url, desdeBase64url } from "./codificacion";
import type { Coordenada } from "./tipos";

/**
 * Vinculos del circulo de cuidado (ADR-046): el modelo de WhatsApp.
 *
 * Quien quiere VER genera una invitacion y la muestra como QR o la manda como enlace.
 * Quien la acepta es quien COMPARTE: al aceptar elige por cuanto tiempo (15 min, 1 h,
 * 8 h o indefinido) y puede cortar en cualquier momento con "Dejar de compartir" —
 * es unilateral, no pide permiso a nadie: el telefono deja de enviar al momento y quien
 * observa lo ve en su siguiente consulta: cada 20 s con la app a la vista, o al volver a ella.
 *
 * La invitacion sin aceptar caduca (ADR-107): como maximo 24 h.
 *
 * La invitacion viaja en el fragmento (#) del enlace a proposito: el fragmento nunca
 * llega al servidor, asi que la clave de cifrado solo existe en los dos telefonos.
 *
 * Todo aqui es puro y sincrono: recibe `ahora`, no lee el reloj ni toca la red.
 */

/* --- Duraciones ------------------------------------------------------------------- */

export interface DuracionCompartir {
  id: string;
  etiqueta: string;
  /** null = indefinida: se comparte hasta que la persona lo detenga. */
  ms: number | null;
}

export const DURACIONES_COMPARTIR: readonly DuracionCompartir[] = [
  { id: "15m", etiqueta: "15 minutos", ms: 15 * 60_000 },
  { id: "1h", etiqueta: "1 hora", ms: 60 * 60_000 },
  { id: "8h", etiqueta: "8 horas", ms: 8 * 60 * 60_000 },
  { id: "indefinida", etiqueta: "Hasta que lo detenga", ms: null },
] as const;

export function duracionPorId(id: string): DuracionCompartir | null {
  return DURACIONES_COMPARTIR.find((d) => d.id === id) ?? null;
}

/* --- Invitacion (lado de quien quiere ver) ----------------------------------------- */

export interface InvitacionCirculo {
  /** Version del formato. La 2 lleva caducidad (ADR-107). */
  v: 2;
  /** Identificador del canal, 16 bytes base64url. */
  id: string;
  /** Clave AES base64url. Solo existe en los dos telefonos. */
  k: string;
  /** Alias publico de quien invita, para que quien acepta sepa a quien le comparte. */
  alias: string;
  /** Epoch ms: pasado este momento ya no se puede aceptar. */
  expiraEn: number;
}

/** Desfase de reloj que se tolera entre el telefono que invita, el que acepta y el servidor. */
export const TOLERANCIA_RELOJ_MS = 5 * 60_000;

/**
 * Plazo de una invitacion nueva. Se queda un poco por debajo de las 24 h para que un
 * reloj adelantado no la haga parecer mas larga de lo que el servidor admite.
 */
export const plazoDeInvitacion = (ahora: number): number =>
  ahora + CIRCULO_API.invitacionTtlMaxMs - TOLERANCIA_RELOJ_MS;

export const invitacionVencida = (expiraEn: number, ahora: number): boolean => ahora >= expiraEn;

const B64URL = /^[A-Za-z0-9_-]+$/;

/** La forma del objeto, sin mirar el reloj. */
function tieneFormaDeInvitacion(valor: unknown): valor is InvitacionCirculo {
  if (typeof valor !== "object" || valor === null) return false;
  const v = valor as Record<string, unknown>;
  return (
    v.v === 2 &&
    typeof v.expiraEn === "number" &&
    Number.isFinite(v.expiraEn) &&
    typeof v.id === "string" &&
    B64URL.test(v.id) &&
    v.id.length >= 16 &&
    v.id.length <= 64 &&
    typeof v.k === "string" &&
    esClaveDeCirculo(v.k) &&
    typeof v.alias === "string" &&
    v.alias.length <= 40
  );
}

/** Valida y vigente: bien formada, sin vencer y con un plazo que no pasa de 24 h. */
export function esInvitacionValida(valor: unknown, ahora: number): valor is InvitacionCirculo {
  return (
    tieneFormaDeInvitacion(valor) &&
    !invitacionVencida(valor.expiraEn, ahora) &&
    valor.expiraEn - ahora <= CIRCULO_API.invitacionTtlMaxMs + TOLERANCIA_RELOJ_MS
  );
}

/** Serializa la invitacion a un token base64url apto para QR y fragmento de URL. */
export function codificarInvitacion(invitacion: InvitacionCirculo): string {
  const json = JSON.stringify(invitacion);
  // btoa espera latin1; el alias puede traer no-ASCII, asi que se pasa por UTF-8.
  return aBase64url(new TextEncoder().encode(json));
}

/**
 * Lee una invitacion desde lo que sea que la persona pego o escaneo: el token pelado,
 * el enlace completo, o una URL con #v=. Distingue la vencida de la que no es una
 * invitacion, para poder decirle a la persona que pida otro codigo. Este texto llega de
 * un QR ajeno y es hostil hasta que se demuestre lo contrario.
 */
export type LecturaInvitacion =
  | { estado: "vigente"; invitacion: InvitacionCirculo }
  | { estado: "vencida" }
  | { estado: "invalida" };

export function leerInvitacion(texto: string, ahora: number): LecturaInvitacion {
  const invitacion = extraerInvitacion(texto);
  if (!invitacion) return { estado: "invalida" };
  if (invitacionVencida(invitacion.expiraEn, ahora)) return { estado: "vencida" };
  return esInvitacionValida(invitacion, ahora)
    ? { estado: "vigente", invitacion }
    : { estado: "invalida" };
}

/** La invitacion si es valida y vigente; si no, null. */
export function decodificarInvitacion(texto: string, ahora: number): InvitacionCirculo | null {
  const lectura = leerInvitacion(texto, ahora);
  return lectura.estado === "vigente" ? lectura.invitacion : null;
}

function extraerInvitacion(texto: string): InvitacionCirculo | null {
  const limpio = texto.trim();
  if (limpio === "" || limpio.length > 2048) return null;

  // Si es un enlace, quedarse con lo que sigue a #v=
  let token = limpio;
  const marca = limpio.indexOf("#v=");
  if (marca !== -1) token = limpio.slice(marca + 3);
  if (!B64URL.test(token)) return null;

  const bytes = desdeBase64url(token);
  if (!bytes) return null;

  try {
    const parseado: unknown = JSON.parse(new TextDecoder().decode(bytes));
    return tieneFormaDeInvitacion(parseado) ? parseado : null;
  } catch {
    return null;
  }
}

/** El enlace que se comparte por WhatsApp cuando el QR no es practico. */
export function enlaceDeInvitacion(origen: string, invitacion: InvitacionCirculo): string {
  return `${origen.replace(/\/$/, "")}/circulo#v=${codificarInvitacion(invitacion)}`;
}

/* --- Otorgamiento (lado de quien comparte) ------------------------------------------ */

export interface OtorgamientoCirculo {
  vinculoId: string;
  /** La clave del sobre: la misma que trajo la invitacion. */
  clave: string;
  /** Alias de quien te va a ver. */
  aliasObservador: string;
  otorgadoEn: number;
  /** null = indefinido: hasta que la persona lo revoque. */
  expiraEn: number | null;
  revocadoEn: number | null;
  /** El canal ya no admite envios con este permiso, y por que (ADR-162). No se vuelve a intentar. */
  inservible?: MotivoVinculoInutil;
}

export const esMotivoInutil = (resultado: string): resultado is MotivoVinculoInutil =>
  (MOTIVOS_VINCULO_INUTIL as readonly string[]).includes(resultado);

/** Anota el rechazo en el permiso con el que se envio; si el codigo se volvio a aceptar, ya es otro. */
export function marcarInservible(
  lista: readonly OtorgamientoCirculo[],
  enviado: Pick<OtorgamientoCirculo, "vinculoId" | "otorgadoEn">,
  motivo: MotivoVinculoInutil,
): OtorgamientoCirculo[] {
  return lista.map((o) =>
    o.vinculoId === enviado.vinculoId && o.otorgadoEn === enviado.otorgadoEn ? { ...o, inservible: motivo } : o,
  );
}

/**
 * La lista de permisos al aceptar un codigo, o null si no se puede aceptar: antes de reemplazar un permiso
 * se compara la clave, y uno que sirve no se cambia por otro con la misma id y distinta clave (V2-146).
 * Sale lo que ya se sabe que no sirve de quien se llama igual (V2-140); nunca uno que funciona: el alias lo
 * puede copiar cualquiera. `desconocidos` son los vinculos que el canal dijo no conocer.
 */
export function permisosTrasAceptar(
  lista: readonly OtorgamientoCirculo[],
  nuevo: OtorgamientoCirculo,
  desconocidos: ReadonlySet<string>,
): OtorgamientoCirculo[] | null {
  const noSirve = (o: OtorgamientoCirculo) => o.inservible !== undefined || desconocidos.has(o.vinculoId);
  if (lista.some((o) => o.vinculoId === nuevo.vinculoId && o.clave !== nuevo.clave && !noSirve(o))) return null;
  return [
    nuevo,
    ...lista.filter(
      (o) => o.vinculoId !== nuevo.vinculoId && !(o.aliasObservador === nuevo.aliasObservador && noSirve(o)),
    ),
  ];
}

/** Si ya comparte, y funciona, con otro que se llama igual que quien manda el codigo (V2-147). */
export const comparteConOtroDeEseNombre = (
  lista: readonly OtorgamientoCirculo[],
  invitacion: Pick<InvitacionCirculo, "id" | "alias">,
  ahora: number,
): boolean =>
  lista.some(
    (o) =>
      o.vinculoId !== invitacion.id &&
      o.aliasObservador === invitacion.alias &&
      o.inservible === undefined &&
      vigenciaDe(o, ahora) === "activo",
  );

/** Los nombres que salen en mas de un renglon: ahi hace falta otro dato para distinguirlos (V2-147). */
export function nombresRepetidos(lista: readonly OtorgamientoCirculo[]): ReadonlySet<string> {
  const vistos = new Set<string>();
  const repetidos = new Set<string>();
  for (const { aliasObservador } of lista) (vistos.has(aliasObservador) ? repetidos : vistos).add(aliasObservador);
  return repetidos;
}

export type VigenciaOtorgamiento = "activo" | "expirado" | "revocado";

export function vigenciaDe(
  otorgamiento: Pick<OtorgamientoCirculo, "expiraEn" | "revocadoEn">,
  ahora: number,
): VigenciaOtorgamiento {
  // La revocacion gana siempre: es la decision explicita de la persona.
  if (otorgamiento.revocadoEn !== null) return "revocado";
  if (otorgamiento.expiraEn !== null && ahora >= otorgamiento.expiraEn) return "expirado";
  return "activo";
}

/** Texto corto del tiempo restante: "43 min", "7 h", "hasta que lo detengas". */
export function restanteLegible(expiraEn: number | null, ahora: number): string {
  if (expiraEn === null) return "hasta que lo detengas";
  const ms = expiraEn - ahora;
  if (ms <= 0) return "expirado";
  if (ms < 60_000) return "menos de 1 min";
  if (ms < 60 * 60_000) return `${Math.round(ms / 60_000).toString()} min`;
  return `${Math.round(ms / (60 * 60_000)).toString()} h`;
}

/* --- Lo que viaja dentro del sobre cifrado ------------------------------------------ */

/**
 * Contenido del sobre que publica quien comparte. El campo expiraEn viaja CIFRADO para
 * que quien observa sepa cuando dejar de esperar; el servidor no lo ve.
 */
export interface PosicionCompartida {
  coordenada: Coordenada;
  precisionM: number | null;
  timestamp: number;
  alias: string;
  expiraEn: number | null;
}

export function esPosicionCompartida(valor: unknown): valor is PosicionCompartida {
  if (typeof valor !== "object" || valor === null) return false;
  const v = valor as Record<string, unknown>;
  const c = v.coordenada as Record<string, unknown> | undefined;
  return (
    typeof c === "object" &&
    c !== null &&
    typeof c.lat === "number" &&
    typeof c.lng === "number" &&
    Number.isFinite(c.lat) &&
    Number.isFinite(c.lng) &&
    Math.abs(c.lat) <= 90 &&
    Math.abs(c.lng) <= 180 &&
    typeof v.timestamp === "number" &&
    typeof v.alias === "string"
  );
}
