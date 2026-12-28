import { VERSION_TERMINOS } from "../../../src/lib/api/contrato";
import { crearApp, type RegistroLog } from "../app";
import type { Config } from "../config";
import type { Repositorio } from "../puertos";
import { RepositorioMemoria } from "./repositorio-memoria";

/** 2026-12-16 15:00 UTC. Todas las pruebas parten de esta hora. */
export const T0 = Date.UTC(2026, 11, 16, 15, 0, 0);

/** Miraflores, redondeada a ~110 m. */
export const MIRAFLORES = { lat: -12.1219, lng: -77.0297 };

export const SECRETO = "secreto-de-prueba-solo-para-vitest-0123456789";

export const CONFIG_BASE: Config = {
  authSecret: SECRETO,
  sesionDemo: true,
  proxySecret: null,
  escalamientoWebhookUrl: null,
  version: "prueba",
};

export interface Montaje {
  app: ReturnType<typeof crearApp>;
  repo: RepositorioMemoria;
  logs: RegistroLog[];
  /** Mueve el reloj del servidor. */
  avanzar: (ms: number) => void;
}

export function montar(
  opciones: {
    config?: Partial<Config>;
    peticion?: typeof fetch;
    /** false = nadie acepto los Terminos todavia. Por defecto todos los aceptaron. */
    consentimiento?: boolean;
    /** Enciende el interruptor del aviso a la autoridad (apagado por defecto, ADR-116). */
    avisoAAutoridadActivo?: boolean;
  } = {},
): Montaje {
  const repo = new RepositorioMemoria();
  if (opciones.consentimiento !== false) {
    repo.consentimientoPorDefecto = {
      versionTerminos: VERSION_TERMINOS,
      aceptadoEn: T0,
      notificaciones: false,
      correoNovedades: false,
    };
  }
  const logs: RegistroLog[] = [];
  let t = T0;
  const app = crearApp({
    repo,
    ahora: () => t,
    config: { ...CONFIG_BASE, ...opciones.config },
    peticion: opciones.peticion,
    avisoAAutoridadActivo: opciones.avisoAAutoridadActivo,
    log: (r) => logs.push(r),
  });
  return { app, repo, logs, avanzar: (ms) => (t += ms) };
}

export interface OpcionesPeticion {
  cuerpo?: unknown;
  /** Texto crudo, para mandar JSON roto. */
  crudo?: string;
  cabeceras?: Record<string, string>;
  /** Id de la sesion demo (cabecera x-vecino-demo). */
  como?: string;
  ip?: string;
}

/** Hace una peticion con `app.request()` y devuelve status, cabeceras y cuerpo JSON. */
export async function pedir(
  m: Montaje,
  metodo: string,
  ruta: string,
  o: OpcionesPeticion = {},
): Promise<{ status: number; cabeceras: Headers; json: Record<string, unknown>; texto: string }> {
  const cabeceras: Record<string, string> = { ...o.cabeceras };
  if (o.como) cabeceras["x-vecino-demo"] = o.como;
  if (o.ip) cabeceras["x-forwarded-for"] = o.ip;
  let body: string | undefined;
  if (o.crudo !== undefined) body = o.crudo;
  else if (o.cuerpo !== undefined) body = JSON.stringify(o.cuerpo);
  if (body !== undefined) cabeceras["content-type"] = "application/json";

  const respuesta = await m.app.request(ruta, { method: metodo, headers: cabeceras, body });
  const texto = await respuesta.text();
  let json: Record<string, unknown> = {};
  try {
    json = JSON.parse(texto) as Record<string, unknown>;
  } catch {
    // Cuerpo no JSON: las pruebas que lo esperan lo comprueban con `texto`.
  }
  return { status: respuesta.status, cabeceras: respuesta.headers, json, texto };
}

/** Nadie guarda su reporte hasta que `cuantos` esten a punto: asi todos revisaron los limites sin ver a los otros. */
export function esperarAQueLleguen(repos: readonly Repositorio[], cuantos: number): void {
  let faltan = cuantos;
  let abrir = () => {};
  const todos = new Promise<void>((listo) => (abrir = listo));
  for (const repo of repos) {
    const insertar = repo.insertarReporte.bind(repo);
    repo.insertarReporte = async (nuevo, ahora, coinciden) => {
      if (--faltan <= 0) abrir();
      await todos;
      return insertar(nuevo, ahora, coinciden);
    };
  }
}

export const reporteValido = (extra: Record<string, unknown> = {}) => ({
  categoria: "actividad_sospechosa",
  descripcion: "Dos personas forzando una puerta en la esquina.",
  coordenada: MIRAFLORES,
  zonaNombreManual: null,
  evidencia: null,
  ...extra,
});

/** Direcciones pseudonimas (0x + 40 hex) que jamas deben salir por la API. */
export const DIRECCION_EN_TEXTO = /0x[0-9a-f]{40}(?![0-9a-f])/i;
