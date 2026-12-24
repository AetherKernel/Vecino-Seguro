import type pg from "pg";
import type { ErrorApi } from "../../src/lib/api/contrato";
import { crearApp, type RegistroLog } from "./app";
import { cargarConfig, ErrorConfiguracion } from "./config";
import { crearRepositorioPostgres, type OpcionesPostgres } from "./db/postgres";
import type { Repositorio } from "./puertos";

/**
 * Punto de entrada para funciones (ADR-124): el entorno de Ensayo corre la misma API dentro del
 * proyecto de Next.js. El contenedor sigue entrando por `servidor.ts`, que aqui no se importa.
 *
 * Diferencias con el contenedor: no abre puerto, no escucha senales y nunca termina el proceso. Si
 * falta configuracion responde 503 y deja el motivo en el log, sin el valor de ninguna variable.
 *
 * No sabe nada de Vercel: quien lo monta le pasa `alCrearPool` (alli va `attachDatabasePool`).
 */

/**
 * Pool por instancia. DATABASE_URL es la direccion agrupada (PgBouncer), asi que cada instancia
 * necesita pocas conexiones. La espera cubre el despertar de una base que escala a cero, y las
 * conexiones ociosas se sueltan pronto porque la instancia puede quedar suspendida.
 */
export const POOL_FUNCIONES = {
  maxConexiones: 4,
  esperaConexionMs: 10_000,
  ociosaMs: 5_000,
} as const;

export interface OpcionesFuncion {
  env: Record<string, string | undefined>;
  alCrearPool?: (pool: pg.Pool) => void;
  /** Solo para pruebas. Por defecto, Postgres. */
  crearRepositorio?: (opciones: OpcionesPostgres) => Repositorio;
  /** Destino de los logs JSON. Por defecto stdout. */
  log?: (registro: RegistroLog) => void;
}

type Atender = (peticion: Request) => Promise<Response>;

function responderSinServicio(): Response {
  const cuerpo: ErrorApi = {
    ok: false,
    codigo: "error_interno",
    mensaje: "El servicio no esta disponible en este momento.",
    proximoPermitidoEn: null,
  };
  return Response.json(cuerpo, {
    status: 503,
    headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
  });
}

/**
 * Devuelve el manejador de peticiones. La configuracion, el repositorio y la app se crean una sola
 * vez, en la primera peticion: importar este modulo o llamar a esta funcion no abre conexiones ni
 * exige variables (el build de Next.js carga las rutas sin ellas).
 */
export function crearManejadorDeFuncion(opciones: OpcionesFuncion): Atender {
  const { env, alCrearPool } = opciones;
  const crearRepositorio = opciones.crearRepositorio ?? crearRepositorioPostgres;
  const log =
    opciones.log ?? ((registro: RegistroLog) => void process.stdout.write(`${JSON.stringify(registro)}\n`));

  let atender: Atender | null = null;

  function preparar(): Atender {
    try {
      const config = cargarConfig(env);
      const urlConexion = env.DATABASE_URL?.trim();
      if (!urlConexion) throw new ErrorConfiguracion("Falta DATABASE_URL.");

      const repo = crearRepositorio({ urlConexion, ...POOL_FUNCIONES, alCrearPool });
      const app = crearApp({ repo, ahora: () => Date.now(), config, log });
      return async (peticion) => app.fetch(peticion);
    } catch (error) {
      // Los mensajes de ErrorConfiguracion solo nombran variables. De cualquier otro error se anota el
      // tipo y nada mas: su mensaje podria traer la cadena de conexion.
      const mensaje =
        error instanceof ErrorConfiguracion
          ? error.message
          : `Error al preparar la API: ${error instanceof Error ? error.name : "desconocido"}.`;
      log({ nivel: "error", evento: "configuracion_invalida", mensaje, ts: new Date().toISOString() });
      return async () => responderSinServicio();
    }
  }

  return (peticion) => (atender ??= preparar())(peticion);
}
