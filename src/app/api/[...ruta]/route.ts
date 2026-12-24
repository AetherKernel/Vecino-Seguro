import { attachDatabasePool } from "@vercel/functions";
import { backendEnVercelActivo } from "../../../../scripts/reglas-env.mjs";

/**
 * API de Vecino Seguro dentro de Vercel, solo para el entorno de Ensayo (ADR-124).
 *
 * Es la misma app de `backend/`, sin reglas propias. /api/auth/... no pasa por aqui: su ruta es mas
 * especifica y sigue en Auth.js. Con BACKEND_URL gana el reenvio de next.config.ts, que Next revisa
 * antes que las rutas dinamicas; ademas esta ruta se cierra.
 *
 * Cerrada responde 404 y ni siquiera carga el codigo del backend.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Atender = (peticion: Request) => Promise<Response>;

let manejador: Promise<Atender> | null = null;

async function cargar(): Promise<Atender> {
  const { crearManejadorDeFuncion } = await import("../../../../backend/src/serverless");
  return crearManejadorDeFuncion({ env: process.env, alCrearPool: attachDatabasePool });
}

async function atender(peticion: Request): Promise<Response> {
  if (!backendEnVercelActivo(process.env)) {
    return new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
  }
  return (await (manejador ??= cargar()))(peticion);
}

// La API usa GET, POST, PUT y DELETE. PATCH y OPTIONS se declaran para que respondan 404 como
// cualquier ruta que no existe: sin ellas Next contestaria 405 y 204 tambien con la ruta cerrada.
export {
  atender as GET,
  atender as POST,
  atender as PUT,
  atender as DELETE,
  atender as PATCH,
  atender as OPTIONS,
};
