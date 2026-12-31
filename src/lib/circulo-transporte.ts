import {
  CIRCULO_API,
  MOTIVOS_VINCULO_INUTIL,
  PREFIJO_API,
  type ErrorApi,
  type MotivoVinculoInutil,
  type SolicitudPublicarSobre,
} from "./api/contrato";
import { tokenDeEscritura, type SobreCifrado } from "./circulo-cifrado";
import { conLimite, pedirConHora } from "./hora-servidor";

/**
 * Cliente del canal del circulo (ADR-046, ADR-107). Lado navegador de /api/circulo/:id.
 *
 * Deliberadamente tonto: sube y baja sobres opacos. Cifrar y descifrar es asunto de
 * quien tiene la clave (circulo-cifrado.ts); decidir que hacer con el contenido es del
 * proveedor. Los errores no lanzan: compartir ubicacion es best-effort y un fallo de
 * red no debe tumbar el latido — se reintenta en el siguiente. Cada respuesta trae ademas la hora del
 * servidor, con la que se mide el plazo (ADR-173).
 */

/**
 * "no_disponible": no hay backend detras de /api (Next responde 404, sin un ErrorApi).
 * "sin_vinculo": hay canal, pero no conoce ese vinculo: nunca registro su invitacion. Es lo que
 * pasa con los creados en la version anterior, y no se arregla reintentando.
 * "invitacion_vencida", "token_invalido", "revocado": el canal dice que ese vinculo ya no admite envios (ADR-162).
 * "fallo": hay canal pero la llamada no salio (red, sesion, limite, servidor). Se reintenta.
 */
export type ResultadoCanal = "ok" | "no_disponible" | "sin_vinculo" | "fallo" | MotivoVinculoInutil;

export interface LecturaBuzon {
  sobre: SobreCifrado | null;
  /** true = quien compartia lo corto; ese vinculo no se reabre. */
  revocado: boolean;
}

const rutaDe = (vinculoId: string) => `${PREFIJO_API}/circulo/${encodeURIComponent(vinculoId)}`;

async function resultadoDe(respuesta: Response): Promise<ResultadoCanal> {
  if (respuesta.ok) return "ok";
  if (![403, 404, 410].includes(respuesta.status)) return "fallo";
  let error: Partial<ErrorApi> | null = null;
  try {
    error = (await respuesta.json()) as Partial<ErrorApi> | null;
  } catch {
    // sin ErrorApi: la respuesta no salio del canal
  }
  if (respuesta.status === 404) return error?.codigo === "no_encontrado" ? "sin_vinculo" : "no_disponible";
  // Un 403 que no dice por que puede ser de un intermediario: se sigue intentando.
  return MOTIVOS_VINCULO_INUTIL.find((m) => m === error?.motivo) ?? "fallo";
}

async function cabecerasDeEscritura(clave: string): Promise<Record<string, string>> {
  return { [CIRCULO_API.cabeceraEscritura]: await tokenDeEscritura(clave) };
}

/**
 * ¿Hay un canal detrás de /api? Se pregunta ANTES de generar un código, para no dejar un
 * contacto «esperando» que nunca va a recibir nada (V2-010). Solo `no_disponible` (404 de Next:
 * no hay backend) bloquea; si la consulta falla por la red se deja intentar y el error sale al
 * generar, como siempre.
 */
export async function consultarCanal(): Promise<"ok" | "no_disponible" | "desconocido"> {
  try {
    const respuesta = await pedirConHora(`${PREFIJO_API}/salud`);
    if (respuesta.ok) return "ok";
    return respuesta.status === 404 ? "no_disponible" : "desconocido";
  } catch {
    return "desconocido";
  }
}

/**
 * Lo llama quien observa al crear la invitacion: sin esto nadie puede escribir en el buzon.
 * "sin_red": no hubo respuesta. "sin_sesion": hay que volver a entrar. Con "fallo" el servidor si respondio, y la
 * conexion no es la causa.
 */
export async function registrarInvitacion(
  vinculoId: string,
  expiraEn: number,
): Promise<ResultadoCanal | "sin_red" | "sin_sesion"> {
  try {
    const respuesta = await pedirConHora(`${rutaDe(vinculoId)}/invitacion`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ expiraEn }),
    });
    if (respuesta.status === 401) return "sin_sesion";
    return await resultadoDe(respuesta);
  } catch {
    return "sin_red";
  }
}

export async function publicarSobre(
  vinculoId: string,
  clave: string,
  sobre: SobreCifrado,
  ttlSegundos: number,
): Promise<ResultadoCanal> {
  try {
    const cuerpo: SolicitudPublicarSobre = { iv: sobre.iv, datos: sobre.datos, ttlSegundos };
    const respuesta = await pedirConHora(rutaDe(vinculoId), {
      method: "PUT",
      headers: { "content-type": "application/json", ...(await cabecerasDeEscritura(clave)) },
      body: JSON.stringify(cuerpo),
      signal: conLimite(),
    });
    return await resultadoDe(respuesta);
  } catch {
    return "fallo";
  }
}

export async function leerSobre(vinculoId: string): Promise<LecturaBuzon | null> {
  try {
    const respuesta = await pedirConHora(rutaDe(vinculoId));
    if (!respuesta.ok) return null;
    const cuerpo = (await respuesta.json()) as { sobre?: SobreCifrado | null; revocado?: unknown };
    return { sobre: cuerpo.sobre ?? null, revocado: cuerpo.revocado === true };
  } catch {
    return null;
  }
}

/** Revoca el vinculo: el servidor borra el sobre y recuerda que se corto. */
export async function revocarSobre(vinculoId: string, clave: string): Promise<ResultadoCanal> {
  try {
    const respuesta = await pedirConHora(rutaDe(vinculoId), {
      method: "DELETE",
      signal: conLimite(),
      headers: await cabecerasDeEscritura(clave),
    });
    return await resultadoDe(respuesta);
  } catch {
    return "fallo";
  }
}
