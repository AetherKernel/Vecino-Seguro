import { randomBytes } from "node:crypto";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";
import { aplicarMigraciones } from "./migraciones";

/**
 * Apoyo de las pruebas de integracion con Postgres real. Cada prueba recibe un ESQUEMA propio (con el
 * `search_path` fijado en la URL), asi las pruebas no se pisan entre si ni con otros datos de la base.
 * Se activan con DATABASE_URL_PRUEBAS; sin ella, se saltan.
 *
 * Local:  docker run -d --name vs-bd-pruebas -e POSTGRES_PASSWORD=solo-local -p 55432:5432 postgres:16-alpine
 *         DATABASE_URL_PRUEBAS=postgres://postgres:solo-local@localhost:55432/postgres
 */

export const URL_PRUEBAS = process.env.DATABASE_URL_PRUEBAS;

export const CARPETA_MIGRACIONES = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "migrations");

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
  const esquema = `vs_prueba_${randomBytes(6).toString("hex")}`;

  const admin = new pg.Client({ connectionString: URL_PRUEBAS });
  await admin.connect();
  await admin.query(`CREATE SCHEMA ${esquema}`);
  await admin.end();

  const url = urlConEsquema(URL_PRUEBAS, esquema);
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
