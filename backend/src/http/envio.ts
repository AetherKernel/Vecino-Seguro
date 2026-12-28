import { createHash } from "node:crypto";
import type { SolicitudPublicarReporte } from "../../../src/lib/api/contrato";

/**
 * Id del reporte que sale de un envio (ADR-157): el mismo envio de la misma persona da siempre el mismo id, asi que la
 * clave primaria impide guardarlo dos veces y el reintento encuentra su propio aviso.
 *
 * Lleva a quien envia, que sale de la sesion: con el identificador de otro sale otro id, que no existe. Lleva tambien
 * lo que se escribio: si cambio algo, es un aviso distinto y pasa por los limites como cualquiera. La coordenada no
 * va, porque el GPS se mueve un poco entre un intento y otro.
 */
export function idDeEnvio(
  autorDireccion: string,
  envio: string,
  { categoria, descripcion, zonaNombreManual, evidencia }: SolicitudPublicarReporte,
): string {
  const partes = [autorDireccion.toLowerCase(), envio, categoria, descripcion, zonaNombreManual, evidencia?.cid ?? null];
  const h = createHash("sha256").update(`vecino-seguro:envio:v1:${JSON.stringify(partes)}`).digest("hex");
  // Con forma de UUID, como los demas ids: la version 8 es la que se calcula.
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-8${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
}
