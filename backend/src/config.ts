import { esSecretoDeProxy } from "../../src/lib/api/contrato";

/**
 * Configuracion del backend, leida del entorno una sola vez al arrancar.
 *
 * Ninguna variable lleva prefijo NEXT_PUBLIC_: todo esto vive solo en el servidor
 * (en Cloud Run vendra de Secret Manager, ADR-105).
 */

export interface Config {
  /** Secreto de Auth.js compartido con Vercel. null = no hay sesiones reales. */
  authSecret: string | null;
  /** Acepta la cabecera `x-vecino-demo` como sesion. SOLO staging local. */
  sesionDemo: boolean;
  /** Webhook de la autoridad (ADR-010). null = el escalamiento es simulado. */
  escalamientoWebhookUrl: string | null;
  /** Secreto compartido con Vercel para creer en la IP que manda (ADR-132). null = como sin el. */
  proxySecret: string | null;
  /** Version que informa /api/salud. */
  version: string;
}

type Entorno = Record<string, string | undefined>;

/** Error de configuracion: el proceso no debe arrancar. */
export class ErrorConfiguracion extends Error {}

export function cargarConfig(env: Entorno): Config {
  const sesionDemo = env.SESION_DEMO === "1";

  // La sesion demo cree en una cabecera que cualquiera puede escribir: en un entorno
  // real equivale a dejar la puerta abierta. K_SERVICE lo define Cloud Run y VERCEL, Vercel.
  if (sesionDemo && (env.K_SERVICE || env.VERCEL || env.NODE_ENV === "production")) {
    throw new ErrorConfiguracion(
      "SESION_DEMO=1 no se permite en Cloud Run (K_SERVICE), en Vercel (VERCEL) ni con NODE_ENV=production.",
    );
  }

  // Auth.js, en el frontend, firma con el valor tal cual. Recortarlo solo aqui daria dos claves distintas
  // y ninguna sesion serviria, sin decir por que: mejor no arrancar.
  const authSecret = env.AUTH_SECRET?.trim() ? env.AUTH_SECRET : null;
  if (authSecret !== null && authSecret !== authSecret.trim()) {
    throw new ErrorConfiguracion("AUTH_SECRET tiene espacios o saltos de linea al principio o al final: quitalos.");
  }
  if (!authSecret && !sesionDemo) {
    throw new ErrorConfiguracion(
      "Falta AUTH_SECRET: sin el no se puede leer la cookie de sesion de Auth.js.",
    );
  }

  const proxySecret = env.PROXY_SECRET?.trim() || null;
  if (proxySecret !== null && !esSecretoDeProxy(proxySecret)) {
    throw new ErrorConfiguracion("PROXY_SECRET debe tener entre 32 y 256 caracteres ASCII, sin espacios.");
  }

  const webhook = env.ESCALATION_WEBHOOK_URL?.trim() || null;

  return {
    authSecret,
    sesionDemo,
    proxySecret,
    escalamientoWebhookUrl: webhook,
    version: env.APP_VERSION?.trim() || "dev",
  };
}

/**
 * Limites de frecuencia por minuto. Muchos vecinos pueden compartir una IP (datos moviles, un edificio, un mercado):
 * con sesion se cuenta a la persona, y la IP solo frena un abuso (ADR-155). Lo que publica, confirma o denuncia
 * conserva un tope bajo por IP: es lo que frena los avisos falsos.
 */
export const LIMITES_TASA = {
  ventanaMs: 60_000,
  /** Avisos y sismos, que salen de la memoria. `ip` es para quien no tiene sesion. En memoria. */
  lectura: { sesion: 60, ip: 1_200 },
  /** Todo lo que hacen juntas, desde una IP, las personas con sesion: lecturas, Circulo y consentimiento. En memoria. */
  conSesion: { ip: 10_000 },
  registro: { ip: 120 },
  publicar: { sesion: 10, ip: 30 },
  corroborar: { sesion: 20, ip: 60 },
  borrar: { sesion: 10, ip: 30 },
  misDatos: { sesion: 10, ip: 30 },
  consentimiento: { sesion: 30 },
  denunciar: { sesion: 10, ip: 30 },
  // Cada persona con quien se comparte gasta 3 por minuto, más una ronda cada vez que se vuelve a la app.
  circuloEscribir: { sesion: 30 },
  circuloLeer: { sesion: 60 },
  escalamiento: { ip: 10 },
} as const;

/**
 * Peticiones que una instancia atiende a la vez; las que pasan reciben un 503 enseguida (ADR-153). Cloud Run debe
 * admitir mas que esto (`max_instance_request_concurrency`): si no, la espera se forma antes de llegar aqui y
 * el telefono se rinde sin saber por que.
 */
export const MAX_EN_CURSO = 100;

/** Cuanto se reutiliza la lista de avisos, igual para todos, antes de volver a la base (ADR-155). */
export const MEMORIA_AVISOS_MS = 2_000;

/** Topes de tamano de cuerpo, en bytes. */
export const TOPES_CUERPO = {
  json: 8 * 1024,
  sobreCirculo: 4096,
} as const;
