import { randomBytes } from "node:crypto";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";
import { exigirConexionDirecta } from "./conexion-directa";
import { aplicarMigraciones } from "./migraciones";

/**
 * Apoyo de las pruebas de integracion con Postgres real. Cada prueba recibe un ESQUEMA propio (con el
 * `search_path` fijado en la URL), asi las pruebas no se pisan entre si ni con otros datos de la base.
 * Se activan con DATABASE_URL_PRUEBAS; sin ella, se saltan.
 *
 * Local:  docker run -d --name vs-bd-pruebas -e POSTGRES_PASSWORD=solo-local -p 55432:5432 postgres:16-alpine
 *         DATABASE_URL_PRUEBAS=postgres://postgres:solo-local@localhost:55432/postgres
 * Neon:   node backend/scripts/pruebas-bd.mjs <archivo .env>   (rama temporal; ver docs/DESPLIEGUE.md)
 */

export const URL_PRUEBAS = process.env.DATABASE_URL_PRUEBAS;

// `pg` completa con PGHOST, PGDATABASE, PGOPTIONS... lo que la URL no traiga: aqui solo vale la URL.
for (const clave of Object.keys(process.env)) if (/^PG[A-Z]/.test(clave)) delete process.env[clave];

export const CARPETA_MIGRACIONES = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "migrations");

/** La base del entorno de Ensayo: las pruebas escriben y borran, asi que nunca van contra ella. */
const BASE_DE_ENSAYO = "barrio_ensayo";
/**
 * Parametros que puede llevar la URL. Lista cerrada: `pg` deja que `host`, `user` u `options` de la consulta
 * manden sobre lo que se lee a simple vista, y entonces el freno miraria un servidor y la prueba iria a otro.
 */
const PARAMETROS_PERMITIDOS = new Set(["sslmode", "channel_binding", "connect_timeout", "application_name"]);
const HOSTS_LOCALES = new Set(["localhost", "127.0.0.1", "[::1]"]);

/**
 * Freno antes de tocar nada. Fuera de este equipo exige nombrar en PRUEBAS_RAMA_TEMPORAL el endpoint de la
 * rama (el primer tramo del host), para que una URL equivocada no baste. Ningun mensaje incluye la URL.
 */
export function exigirBaseDePruebas(urlConexion: string, env: Record<string, string | undefined>): void {
  let url: URL;
  try {
    url = new URL(urlConexion);
  } catch {
    throw new Error("DATABASE_URL_PRUEBAS no es una URL valida.");
  }
  if (url.protocol !== "postgres:" && url.protocol !== "postgresql:") {
    throw new Error("DATABASE_URL_PRUEBAS tiene que empezar con postgres:// o postgresql://.");
  }
  if ([...url.searchParams.keys()].some((clave) => !PARAMETROS_PERMITIDOS.has(clave))) {
    throw new Error(`DATABASE_URL_PRUEBAS solo puede llevar estos parametros: ${[...PARAMETROS_PERMITIDOS].join(", ")}.`);
  }
  exigirConexionDirecta(urlConexion);
  let base: string;
  try {
    base = decodeURIComponent(url.pathname.slice(1)).trim();
  } catch {
    throw new Error("El nombre de la base en DATABASE_URL_PRUEBAS no es valido.");
  }
  if (!url.hostname || !base) throw new Error("DATABASE_URL_PRUEBAS tiene que decir el servidor y la base.");
  if (base === BASE_DE_ENSAYO) {
    throw new Error(`Las pruebas no corren contra ${BASE_DE_ENSAYO}: crea otra base en la rama temporal.`);
  }
  if (HOSTS_LOCALES.has(url.hostname)) return;
  if (env.PRUEBAS_RAMA_TEMPORAL?.trim() !== url.hostname.split(".")[0]) {
    throw new Error(
      "Base remota: pon en PRUEBAS_RAMA_TEMPORAL el endpoint de la rama temporal (el primer tramo del host).",
    );
  }
}

/** La misma base por el agrupador de Neon (`-pooler`). null si no es Neon: ahi no hay agrupador que probar. */
export function urlAgrupada(urlConexion: string | undefined): string | null {
  if (!urlConexion || !URL.canParse(urlConexion)) return null;
  const url = new URL(urlConexion);
  if (!url.hostname.endsWith(".neon.tech")) return null;
  const [endpoint = "", ...resto] = url.hostname.split(".");
  url.hostname = [endpoint.endsWith("-pooler") ? endpoint : `${endpoint}-pooler`, ...resto].join(".");
  return url.toString();
}

export interface EsquemaDePrueba {
  /** URL de conexion que apunta al esquema (usar con crearRepositorioPostgres / aplicarMigraciones). */
  url: string;
  esquema: string;
  /** Consulta directa al esquema, para inspeccionar tablas sin pasar por el repositorio. */
  consultar<R extends pg.QueryResultRow>(texto: string, valores?: unknown[]): Promise<pg.QueryResult<R>>;
  eliminar(): Promise<void>;
}

export function urlConEsquema(urlBase: string, esquema: string): string {
  const url = new URL(urlBase);
  url.searchParams.set("options", `-c search_path=${esquema}`);
  return url.toString();
}

export async function crearEsquemaDePrueba(opciones: { migrar?: boolean } = {}): Promise<EsquemaDePrueba> {
  if (!URL_PRUEBAS) throw new Error("DATABASE_URL_PRUEBAS no esta definida");
  exigirBaseDePruebas(URL_PRUEBAS, process.env);
  const esquema = `vs_prueba_${randomBytes(6).toString("hex")}`;

  const admin = new pg.Client({ connectionString: URL_PRUEBAS });
  await admin.connect();
  await admin.query(`CREATE SCHEMA ${esquema}`);
  await admin.end();

  const url = urlConEsquema(URL_PRUEBAS, esquema);
  // Si el servidor ignorara el `search_path` de la URL, las pruebas escribirian en `public`.
  const sonda = new pg.Client({ connectionString: url });
  await sonda.connect();
  const { rows } = await sonda.query<{ actual: string | null }>("SELECT current_schema() AS actual");
  await sonda.end();
  if (rows[0]?.actual !== esquema) throw new Error("La conexion no quedo en el esquema de prueba: no se sigue.");

  if (opciones.migrar !== false) await aplicarMigraciones(url, CARPETA_MIGRACIONES);

  const pool = new pg.Pool({ connectionString: url, max: 2 });
  return {
    url,
    esquema,
    consultar: (texto, valores) => pool.query(texto, valores),
    async eliminar() {
      await pool.end();
      const cliente = new pg.Client({ connectionString: URL_PRUEBAS });
      await cliente.connect();
      await cliente.query(`DROP SCHEMA ${esquema} CASCADE`);
      await cliente.end();
    },
  };
}
