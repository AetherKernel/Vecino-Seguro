/**
 * Reglas sobre las variables de entorno, separadas de preflight-env.mjs para poder
 * probarlas: son funciones puras, sin leer archivos ni el entorno.
 *
 * La lista de publicas permitidas sale de .env.example. El orden importa: primero se
 * rechazan los nombres que parecen secretos y recien despues se mira la lista, asi que
 * documentar por error una variable peligrosa no la autoriza.
 */

/**
 * Nombres que casi siempre designan un secreto. «CLAVE» y «CONTRASENA» valen igual que «KEY» y
 * «PASSWORD»: un nombre con pinta de secreto falla siempre, también en español. Una clave que de
 * verdad deba ir en el navegador es una excepción explícita que aprueba una persona, no un nombre
 * que esquiva el patrón.
 */
const PATRON_SECRETO =
  /(JWT|SECRET|PASSWORD|PASSWD|CONTRASENA|CLAVE|PRIVATE|CREDENTIAL|WEBHOOK|_TOKEN|APIKEY|API_KEY|ACCESS_KEY|MNEMONIC|SEED_PHRASE)/i;

/** Vercel las expone por su cuenta en el build: no son nuestras ni van en .env.example. */
const PUBLICAS_DE_VERCEL = new Set(
  [
    "URL",
    "ENV",
    "TARGET_ENV",
    "GIT_COMMIT_SHA",
    "GIT_COMMIT_REF",
    "GIT_COMMIT_MESSAGE",
    "GIT_PROVIDER",
    "GIT_REPO_SLUG",
    "GIT_REPO_OWNER",
    "GIT_REPO_ID",
    "GIT_COMMIT_AUTHOR_LOGIN",
    "GIT_COMMIT_AUTHOR_NAME",
    "GIT_PULL_REQUEST_ID",
    "DEPLOYMENT_ID",
    "PROJECT_PRODUCTION_URL",
    "BRANCH_URL",
    "REGION",
  ].map((sufijo) => `NEXT_PUBLIC_VERCEL_${sufijo}`),
);

/**
 * Nombres NEXT_PUBLIC_* declarados (sin comentar) en el contenido de un archivo .env.
 * @param {string} contenido
 * @returns {Set<string>}
 */
export function publicasDeclaradas(contenido) {
  const nombres = new Set();
  for (const linea of contenido.split("\n")) {
    const coincide = /^\s*(NEXT_PUBLIC_[A-Za-z0-9_]+)\s*=/.exec(linea);
    if (coincide?.[1]) nombres.add(coincide[1]);
  }
  return nombres;
}

/**
 * @param {Iterable<string>} claves Nombres de las variables del entorno efectivo.
 * @param {ReadonlySet<string>} declaradas Las de .env.example.
 * @returns {{ errores: string[], avisos: string[] }}
 */
export function revisarPublicas(claves, declaradas) {
  const errores = [];
  const avisos = [];

  for (const clave of claves) {
    if (!clave.startsWith("NEXT_PUBLIC_")) continue;

    if (PATRON_SECRETO.test(clave)) {
      errores.push(
        `${clave} lleva el prefijo NEXT_PUBLIC_ y su nombre parece un secreto.\n` +
          `      Next incrusta toda variable NEXT_PUBLIC_* en el JavaScript del navegador:\n` +
          `      su valor quedaria publicado, aunque figure en .env.example. Quita el prefijo\n` +
          `      y leela solo desde el servidor (como el backend con ESCALATION_WEBHOOK_URL).`,
      );
    } else if (!declaradas.has(clave) && !PUBLICAS_DE_VERCEL.has(clave)) {
      avisos.push(
        `${clave} no esta en .env.example. Si es intencional, declarala alli. ` +
          `Recuerda que sera visible en el navegador.`,
      );
    }
  }

  return { errores, avisos };
}

/** @typedef {Record<string, string | undefined>} Entorno */

/** @param {Entorno} env @param {string} clave */
const valorDe = (env, clave) => env[clave]?.trim() ?? "";

/**
 * Doble cierre de la API dentro de Vercel (ADR-124): hace falta BACKEND_EN_VERCEL=1 y un entorno de la
 * lista permitida (VERCEL_ENV preview o development). Sin VERCEL_ENV solo se abre fuera de Vercel y con
 * NODE_ENV distinto de production, o sea `next dev`: si no se sabe donde corre, queda cerrada. Con
 * BACKEND_URL tambien: ahi manda el reenvio al contenedor. La usan la ruta y el preflight.
 * @param {Entorno} env
 * @returns {boolean}
 */
export function backendEnVercelActivo(env) {
  if (valorDe(env, "BACKEND_EN_VERCEL") !== "1") return false;
  if (valorDe(env, "BACKEND_URL")) return false;
  if (valorDe(env, "VERCEL_TARGET_ENV") === "production") return false;
  const entorno = valorDe(env, "VERCEL_ENV");
  if (entorno) return entorno === "preview" || entorno === "development";
  return !valorDe(env, "VERCEL") && valorDe(env, "NODE_ENV") !== "production";
}

/**
 * Avisos sobre donde responde la API, segun el modo del registro. Nunca incluyen el valor de una variable.
 * @param {Entorno} env
 * @param {string} modo
 * @returns {string[]}
 */
export function avisosDeBackend(env, modo) {
  const avisos = [];
  const pedido = valorDe(env, "BACKEND_EN_VERCEL");
  const conUrl = valorDe(env, "BACKEND_URL") !== "";
  const enVercel = backendEnVercelActivo(env);

  if (pedido && pedido !== "1") {
    avisos.push("BACKEND_EN_VERCEL solo se activa con el valor 1: con cualquier otro, la API de Vercel queda cerrada.");
  } else if (pedido && conUrl) {
    avisos.push("Hay BACKEND_URL y BACKEND_EN_VERCEL: gana BACKEND_URL y la API de Vercel queda cerrada.");
  } else if (pedido && !enVercel) {
    avisos.push("BACKEND_EN_VERCEL=1 no abre la API en produccion ni sin VERCEL_ENV: /api/... respondera 404.");
  } else if (enVercel && !valorDe(env, "VERCEL_ENV")) {
    avisos.push("BACKEND_EN_VERCEL=1 sin VERCEL_ENV solo abre la API con npm run dev: compilada respondera 404.");
  }
  // Auth.js usa el valor tal cual y el backend lo rechaza: sin esto, el motivo solo se veria en el log.
  if ((enVercel || conUrl) && env.AUTH_SECRET && env.AUTH_SECRET !== env.AUTH_SECRET.trim()) {
    avisos.push("AUTH_SECRET tiene espacios o saltos de linea al principio o al final: el backend no arrancara.");
  }

  // La misma regla que `esSecretoDeProxy` (src/lib/api/contrato.ts): con otro valor, Vercel no manda la IP.
  const proxy = valorDe(env, "PROXY_SECRET");
  if (proxy && !/^[\x21-\x7e]{32,256}$/.test(proxy)) {
    avisos.push("PROXY_SECRET debe tener entre 32 y 256 caracteres ASCII sin espacios: se ignora y el backend no arrancara con el.");
  }

  if (enVercel) {
    const faltan = ["DATABASE_URL", "AUTH_SECRET"].filter((clave) => !valorDe(env, clave));
    if (faltan.length > 0) {
      avisos.push(`BACKEND_EN_VERCEL=1 pero falta ${faltan.join(" y ")}: /api/... respondera 503.`);
    }
    if (valorDe(env, "VERCEL") && valorDe(env, "SESION_DEMO") === "1") {
      avisos.push("SESION_DEMO=1 no se permite en Vercel: /api/... respondera 503. Quitala.");
    }
  }

  if (modo === "api" && !conUrl && !enVercel) {
    avisos.push(
      "NEXT_PUBLIC_REGISTRO_MODO=api pero no hay backend (ni BACKEND_URL ni BACKEND_EN_VERCEL=1 fuera de " +
        "produccion): las llamadas a /api/... no llegan a ningun lado y la app mostrara que no puede conectarse.",
    );
  }
  if (modo === "simulado" && (conUrl || enVercel)) {
    avisos.push(
      `Hay ${conUrl ? "BACKEND_URL" : "BACKEND_EN_VERCEL"} pero NEXT_PUBLIC_REGISTRO_MODO no es api: los reportes ` +
        "seguiran en el dispositivo (solo sismos, escalamiento y circulo usaran el backend).",
    );
  }
  return avisos;
}
