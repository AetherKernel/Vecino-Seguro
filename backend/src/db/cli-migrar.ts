import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { exigirConexionDirecta } from "./conexion-directa";
import { aplicarMigraciones } from "./migraciones";

/**
 * Punto de entrada `migrar` (`node dist/migrar.js`). Lee:
 *  - DATABASE_URL (obligatoria).
 *  - MIGRACIONES_DIR (opcional). Si falta: la carpeta `migrations` junto al ejecutable
 *    (en la imagen, `dist/migrations`) o, en desarrollo, `backend/migrations`.
 */

function carpetaDeMigraciones(): string {
  const explicita = process.env.MIGRACIONES_DIR;
  if (explicita) return explicita;

  const aqui = dirname(fileURLToPath(import.meta.url));
  const candidatas = [join(aqui, "migrations"), join(aqui, "..", "..", "migrations")];
  const encontrada = candidatas.find((ruta) => existsSync(ruta));
  if (!encontrada) {
    throw new Error(`No se encontro la carpeta de migraciones. Probe: ${candidatas.join(", ")}. Define MIGRACIONES_DIR.`);
  }
  return encontrada;
}

async function main(): Promise<void> {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("Falta DATABASE_URL");
  exigirConexionDirecta(url);

  const carpeta = carpetaDeMigraciones();
  const aplicadas = await aplicarMigraciones(url, carpeta);
  if (aplicadas.length === 0) {
    console.log(`Migraciones al dia (${carpeta}).`);
  } else {
    for (const version of aplicadas) console.log(`Aplicada: ${version}`);
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
