import { createHash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import pg from "pg";

/**
 * Runner de migraciones SQL versionadas (ADR-106).
 *
 * - Los archivos son `NNNN_nombre.sql` en una carpeta; se aplican en orden numerico y solo avanzan.
 * - Cada archivo corre dentro de UNA transaccion junto con su fila en `schema_migrations`: o queda
 *   aplicado y anotado, o no queda nada. Los archivos no llevan BEGIN/COMMIT propios.
 * - Una migracion ya aplicada cuyo archivo cambio (otra suma SHA-256) aborta: las migraciones no se editan.
 * - Un candado de sesion (advisory) hace que dos contenedores arrancando a la vez no apliquen lo mismo
 *   dos veces: el segundo espera y luego no encuentra nada pendiente.
 * - `schema_migrations` la crea el propio runner (hace falta antes de la primera migracion).
 */

const PATRON_ARCHIVO = /^(\d{4})_[a-z0-9_]+\.sql$/;

/** Clave del candado de migraciones. Distinta de la del registro (ver postgres.ts). */
const CANDADO_MIGRACIONES = 7_405_190_001;

interface Migracion {
  version: string;
  sql: string;
  suma: string;
}

export async function leerMigraciones(carpeta: string): Promise<Migracion[]> {
  const nombres = (await readdir(carpeta)).filter((n) => n.endsWith(".sql")).sort();
  const migraciones: Migracion[] = [];
  const numeros = new Set<string>();

  for (const nombre of nombres) {
    const coincidencia = PATRON_ARCHIVO.exec(nombre);
    if (!coincidencia) {
      throw new Error(`Nombre de migracion invalido: ${nombre} (se espera NNNN_nombre_en_minusculas.sql)`);
    }
    const numero = coincidencia[1] ?? "";
    if (numeros.has(numero)) throw new Error(`Numero de migracion repetido: ${numero}`);
    numeros.add(numero);

    const sql = await readFile(join(carpeta, nombre), "utf8");
    migraciones.push({
      version: nombre.slice(0, -".sql".length),
      sql,
      suma: createHash("sha256").update(sql).digest("hex"),
    });
  }
  return migraciones;
}

/**
 * Aplica las migraciones pendientes de `carpeta` y devuelve las versiones aplicadas en esta llamada
 * (vacio si ya estaba al dia).
 */
export async function aplicarMigraciones(urlConexion: string, carpeta: string): Promise<string[]> {
  const migraciones = await leerMigraciones(carpeta);
  const cliente = new pg.Client({ connectionString: urlConexion });
  await cliente.connect();
  const aplicadas: string[] = [];

  try {
    await cliente.query("SELECT pg_advisory_lock($1)", [CANDADO_MIGRACIONES]);
    try {
      await cliente.query(
        `CREATE TABLE IF NOT EXISTS schema_migrations (
           version     text PRIMARY KEY,
           suma        text NOT NULL,
           aplicada_en timestamptz NOT NULL DEFAULT now()
         )`,
      );
      const { rows } = await cliente.query<{ version: string; suma: string }>(
        "SELECT version, suma FROM schema_migrations",
      );
      const previas = new Map(rows.map((fila) => [fila.version, fila.suma]));

      for (const migracion of migraciones) {
        const sumaPrevia = previas.get(migracion.version);
        if (sumaPrevia !== undefined) {
          if (sumaPrevia !== migracion.suma) {
            throw new Error(
              `La migracion ${migracion.version} ya estaba aplicada y su archivo cambio. ` +
                "Las migraciones no se editan: agrega una nueva.",
            );
          }
          continue;
        }
        await cliente.query("BEGIN");
        try {
          await cliente.query(migracion.sql);
          await cliente.query("INSERT INTO schema_migrations (version, suma) VALUES ($1, $2)", [
            migracion.version,
            migracion.suma,
          ]);
          await cliente.query("COMMIT");
        } catch (error) {
          await cliente.query("ROLLBACK");
          throw error;
        }
        aplicadas.push(migracion.version);
      }
    } finally {
      await cliente.query("SELECT pg_advisory_unlock($1)", [CANDADO_MIGRACIONES]);
    }
  } finally {
    await cliente.end();
  }
  return aplicadas;
}
