import { exigirConexionDirecta } from "./conexion-directa";
import { sembrarDemo } from "./demo";
import { crearRepositorioPostgres } from "./postgres";

/**
 * Siembra datos de DEMO sinteticos en la base de `DATABASE_URL` (staging local con docker compose).
 *
 * Se niega a correr si el registro ya tiene entradas: asi no mezcla datos inventados con reales.
 * `--forzar` lo salta (solo para una base de staging que se quiere completar).
 */
async function main(): Promise<void> {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("Falta DATABASE_URL");
  exigirConexionDirecta(url);

  const repo = crearRepositorioPostgres({ urlConexion: url, maxConexiones: 2 });
  try {
    const cabeza = await repo.cabezaRegistro();
    if (cabeza > 0 && !process.argv.includes("--forzar")) {
      throw new Error(
        `La base ya tiene ${cabeza} entradas en el registro. No se siembra encima de datos existentes (usa --forzar solo en staging).`,
      );
    }
    // Este es el borde del proceso: aqui, y solo aqui, se lee el reloj.
    const resumen = await sembrarDemo(repo, Date.now());
    console.log(`Demo sembrada: ${resumen.reportes} reportes y ${resumen.corroboraciones} corroboraciones (datos inventados).`);
  } finally {
    await repo.cerrar();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
