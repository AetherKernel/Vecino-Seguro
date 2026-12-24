import { CIRCULO_API, PREFIJO_API, type SolicitudPublicarSobre } from "./api/contrato";
import { tokenDeEscritura, type SobreCifrado } from "./circulo-cifrado";

/**
 * Cliente del canal del circulo (ADR-046, ADR-107). Lado navegador de /api/circulo/:id.
 *
 * Deliberadamente tonto: sube y baja sobres opacos. Cifrar y descifrar es asunto de
 * quien tiene la clave (circulo-cifrado.ts); decidir que hacer con el contenido es del
 * proveedor. Los errores no lanzan: compartir ubicacion es best-effort y un fallo de
 * red no debe tumbar el latido — se reintenta en el siguiente.
 */

/**
 * "no_disponible": no hay backend detras de /api (Next responde 404).
 * "fallo": hay canal pero la llamada no salio (red, sesion, rechazo).
 */
export type ResultadoCanal = "ok" | "no_disponible" | "fallo";

export interface LecturaBuzon {
  sobre: SobreCifrado | null;
  /** true = quien compartia lo corto; ese vinculo no se reabre. */
  revocado: boolean;
}

const rutaDe = (vinculoId: string) => `${PREFIJO_API}/circulo/${encodeURIComponent(vinculoId)}`;

const resultadoDe = (respuesta: Response): ResultadoCanal =>
  respuesta.ok ? "ok" : respuesta.status === 404 ? "no_disponible" : "fallo";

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
    const respuesta = await fetch(`${PREFIJO_API}/salud`, { cache: "no-store" });
    if (respuesta.ok) return "ok";
    return respuesta.status === 404 ? "no_disponible" : "desconocido";
  } catch {
    return "desconocido";
  }
}

/** Lo llama quien observa al crear la invitacion: sin esto nadie puede escribir en el buzon. */
export async function registrarInvitacion(
  vinculoId: string,
  expiraEn: number,
): Promise<ResultadoCanal> {
  try {
    const respuesta = await fetch(`${rutaDe(vinculoId)}/invitacion`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ expiraEn }),
    });
    return resultadoDe(respuesta);
  } catch {
    return "fallo";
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
    const respuesta = await fetch(rutaDe(vinculoId), {
      method: "PUT",
      headers: { "content-type": "application/json", ...(await cabecerasDeEscritura(clave)) },
      body: JSON.stringify(cuerpo),
    });
    return resultadoDe(respuesta);
  } catch {
    return "fallo";
  }
}

export async function leerSobre(vinculoId: string): Promise<LecturaBuzon | null> {
  try {
    const respuesta = await fetch(rutaDe(vinculoId));
    if (!respuesta.ok) return null;
    const cuerpo = (await respuesta.json()) as { sobre?: SobreCifrado | null; revocado?: unknown };
    return { sobre: cuerpo.sobre ?? null, revocado: cuerpo.revocado === true };
  } catch {
    return null;
  }
}

/** Revoca el vinculo: el servidor borra el sobre y recuerda que se corto. */
export async function revocarSobre(vinculoId: string, clave: string): Promise<boolean> {
  try {
    const respuesta = await fetch(rutaDe(vinculoId), {
      method: "DELETE",
      headers: await cabecerasDeEscritura(clave),
    });
    return respuesta.ok;
  } catch {
    return false;
  }
}
