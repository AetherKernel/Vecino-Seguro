import { serve } from "@hono/node-server";
import { crearApp } from "./app";
import { cargarConfig, ErrorConfiguracion } from "./config";
import { crearRepositorioPostgres, POOL_CONTENEDOR } from "./db/postgres";

/**
 * Punto de entrada del contenedor (Cloud Run / docker compose).
 *
 * Variables: PORT (8080 por defecto), DATABASE_URL, AUTH_SECRET, y las de `config.ts`.
 * Cierra limpio con SIGTERM: Cloud Run lo envia antes de apagar la instancia.
 */

const registrar = (nivel: string, evento: string, extra: Record<string, unknown> = {}) => {
  process.stdout.write(`${JSON.stringify({ nivel, evento, ...extra, ts: new Date().toISOString() })}\n`);
};

function main(): void {
  let config;
  try {
    config = cargarConfig(process.env);
  } catch (error) {
    if (error instanceof ErrorConfiguracion) {
      registrar("error", "configuracion_invalida", { mensaje: error.message });
      process.exit(1);
    }
    throw error;
  }

  const urlConexion = process.env.DATABASE_URL;
  if (!urlConexion) {
    registrar("error", "configuracion_invalida", { mensaje: "Falta DATABASE_URL." });
    process.exit(1);
  }

  const puerto = Number(process.env.PORT ?? "8080");
  if (!Number.isInteger(puerto) || puerto < 1 || puerto > 65535) {
    registrar("error", "configuracion_invalida", { mensaje: "PORT invalido." });
    process.exit(1);
  }

  const repo = crearRepositorioPostgres({ urlConexion, ...POOL_CONTENEDOR });
  const app = crearApp({ repo, ahora: () => Date.now(), config, comprimirLista: true });

  const servidor = serve({ fetch: app.fetch, port: puerto, hostname: "0.0.0.0" }, () => {
    registrar("info", "escuchando", { puerto, demo: config.sesionDemo });
  });

  let cerrando = false;
  const cerrar = (senal: string) => {
    if (cerrando) return;
    cerrando = true;
    registrar("info", "cerrando", { senal });
    // Cloud Run da 10 s tras SIGTERM: si algo cuelga, se sale de todas formas.
    const limite = setTimeout(() => process.exit(1), 8000);
    limite.unref();
    servidor.close(() => {
      repo
        .cerrar()
        .catch(() => undefined)
        .finally(() => process.exit(0));
    });
  };
  process.on("SIGTERM", () => cerrar("SIGTERM"));
  process.on("SIGINT", () => cerrar("SIGINT"));
}

main();
