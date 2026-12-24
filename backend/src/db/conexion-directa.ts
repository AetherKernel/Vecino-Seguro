/**
 * Migrar y sembrar van por la conexion directa (ADR-124). El candado de las migraciones es de sesion y
 * detras de PgBouncer en modo transaccion quedaria tomado en una conexion ajena. Neon marca la
 * direccion agrupada con `-pooler` al final del primer tramo del host.
 */
export function exigirConexionDirecta(urlConexion: string): void {
  let host: string;
  try {
    host = new URL(urlConexion).hostname;
  } catch {
    return; // Una cadena mal formada la rechaza pg al conectar.
  }
  if (host.split(".")[0]?.endsWith("-pooler")) {
    throw new Error(
      "DATABASE_URL apunta a la conexion agrupada (-pooler). Usa la conexion directa para migrar o sembrar.",
    );
  }
}
