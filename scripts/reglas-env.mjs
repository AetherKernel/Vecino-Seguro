/**
 * Reglas sobre las variables NEXT_PUBLIC_*, separadas de preflight-env.mjs para poder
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
