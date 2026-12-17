import type { Context } from "hono";
import { ErrorHttp } from "./errores";

/**
 * Lee el cuerpo como texto con un tope de bytes, cortando la lectura en cuanto se pasa:
 * un cliente que miente en Content-Length no puede hacer que se bufferice de mas.
 */
export async function leerTexto(c: Context, maxBytes: number): Promise<string> {
  const declarado = c.req.header("content-length");
  if (declarado !== undefined) {
    const n = Number(declarado);
    if (!Number.isFinite(n) || n < 0) throw new ErrorHttp("entrada_invalida", "Content-Length invalido.");
    if (n > maxBytes) throw new ErrorHttp("entrada_invalida", "Cuerpo demasiado grande.", { status: 413 });
  }

  const flujo = c.req.raw.body;
  if (!flujo) return "";

  const lector = flujo.getReader();
  const trozos: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await lector.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await lector.cancel().catch(() => undefined);
      throw new ErrorHttp("entrada_invalida", "Cuerpo demasiado grande.", { status: 413 });
    }
    trozos.push(value);
  }

  const bytes = new Uint8Array(total);
  let pos = 0;
  for (const t of trozos) {
    bytes.set(t, pos);
    pos += t.byteLength;
  }
  return new TextDecoder("utf-8", { fatal: false }).decode(bytes);
}

/** Cuerpo JSON con tope de tamano. Un cuerpo vacio o ilegible es `entrada_invalida`. */
export async function leerJson(c: Context, maxBytes: number): Promise<unknown> {
  const texto = await leerTexto(c, maxBytes);
  try {
    return JSON.parse(texto);
  } catch {
    throw new ErrorHttp("entrada_invalida", "El cuerpo no es JSON valido.");
  }
}
