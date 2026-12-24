import { NextResponse, type NextRequest } from "next/server";
import { cabecerasParaBackend } from "@/lib/ip-cliente";

/**
 * Le dice al backend la IP real de quien llama (ADR-132). Corre antes del reenvio de next.config.ts
 * y solo en la API: las paginas siguen estaticas. Sin PROXY_SECRET no cambia nada.
 */
export function middleware(peticion: NextRequest): NextResponse {
  const headers = cabecerasParaBackend(peticion.headers, {
    PROXY_SECRET: process.env.PROXY_SECRET,
    VERCEL: process.env.VERCEL,
    DOMINIO_CLOUDFLARE: process.env.DOMINIO_CLOUDFLARE,
  });
  return headers === null ? NextResponse.next() : NextResponse.next({ request: { headers } });
}

/** Las mismas rutas que se reenvian: todo /api/... menos Auth.js. */
export const config = { matcher: "/api/:ruta((?!auth(?:/|$)).*)" };
