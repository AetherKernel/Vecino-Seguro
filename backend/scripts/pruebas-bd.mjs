#!/usr/bin/env node
/**
 * Pruebas de Postgres contra una base remota temporal (una rama de Neon). ESCRIBEN Y BORRAN: nunca la base
 * de Ensayo; `exigirBaseDePruebas` (src/db/pruebas-bd.ts) la rechaza.
 *
 *   node backend/scripts/pruebas-bd.mjs <archivo .env>
 *
 * El archivo, fuera del repositorio, lleva dos lineas:
 *   DATABASE_URL_PRUEBAS=   conexion DIRECTA (sin -pooler) a una base que no sea la de Ensayo
 *   PRUEBAS_RAMA_TEMPORAL=  endpoint de esa rama: el primer tramo del host
 *
 * La direccion no va en el comando y se tapa en la salida, junto con el host, el usuario y la clave.
 */
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { createInterface } from "node:readline";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseEnv } from "node:util";

const backend = join(dirname(fileURLToPath(import.meta.url)), "..");

function salir(mensaje) {
  console.error(`[pruebas-bd] ${mensaje}`);
  process.exit(1);
}

const archivo = process.argv[2];
if (!archivo) salir("Falta la ruta del archivo .env.");
let leidas;
try {
  leidas = parseEnv(readFileSync(archivo, "utf8"));
} catch {
  salir("No se pudo leer el archivo .env.");
}
const direccion = leidas.DATABASE_URL_PRUEBAS?.trim();
if (!direccion) salir("El archivo no define DATABASE_URL_PRUEBAS.");
if (!URL.canParse(direccion)) salir("DATABASE_URL_PRUEBAS no es una URL valida.");

const url = new URL(direccion);
const endpoint = url.hostname.split(".")[0];
const secretos = [direccion, url.password, decodeURIComponent(url.password), url.hostname, endpoint, url.username]
  .filter((s) => s.length > 3)
  .sort((a, b) => b.length - a.length);
const tapar = (linea) => secretos.reduce((texto, s) => texto.replaceAll(s, "[oculto]"), linea);

const env = { ...process.env, DATABASE_URL_PRUEBAS: direccion, PRUEBAS_RAMA_TEMPORAL: leidas.PRUEBAS_RAMA_TEMPORAL ?? "" };
delete env.DATABASE_URL;
// `pg` completaria con ellas lo que falte en la direccion.
for (const clave of Object.keys(env)) if (/^PG[A-Z]/i.test(clave)) delete env[clave];

// La red hasta la base suma en cada consulta: los limites por defecto de vitest (5 y 10 s) no alcanzan.
const hijo = spawn(
  process.execPath,
  [join(backend, "node_modules/vitest/vitest.mjs"), "run", "src/db", "--testTimeout=120000", "--hookTimeout=120000"],
  { cwd: backend, env, stdio: ["ignore", "pipe", "pipe"] },
);
for (const [origen, destino] of [
  [hijo.stdout, process.stdout],
  [hijo.stderr, process.stderr],
]) {
  createInterface({ input: origen }).on("line", (linea) => destino.write(`${tapar(linea)}\n`));
}
hijo.on("error", () => salir("No se pudo iniciar vitest. Corre antes: npm --prefix backend ci"));
hijo.on("close", (codigo) => process.exit(codigo ?? 1));
