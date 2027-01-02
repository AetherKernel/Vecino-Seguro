import type { SolicitudPublicarReporte } from "./api/contrato";
import { bytesAHex } from "./codificacion";

/** Un envio que salio del telefono: con que se repite y que id tiene su aviso si se guardo (ADR-157). */
export interface EnvioHecho {
  /** Va en `CABECERA_ENVIO`, igual en cada reintento. */
  clave: string;
  idAviso: string;
}

/**
 * Id del reporte que sale de un envio (ADR-157): el mismo envio de la misma persona da siempre el mismo id, asi que la
 * clave primaria impide guardarlo dos veces y el reintento encuentra su propio aviso. El servidor lo usa al guardar, y
 * la app, para reconocer en la lista un aviso cuya respuesta no llego.
 *
 * Lleva a quien envia, que en el servidor sale de la sesion: con el identificador de otro sale otro id, que no existe.
 * Lleva tambien lo que se escribio: si cambio algo, es un aviso distinto y pasa por los limites como cualquiera. La
 * coordenada no va, porque el GPS se mueve un poco entre un intento y otro.
 */
export async function idDeEnvio(
  autorDireccion: string,
  clave: string,
  { categoria, descripcion, zonaNombreManual, evidencia }: Omit<SolicitudPublicarReporte, "coordenada">,
): Promise<string> {
  const partes = [autorDireccion.toLowerCase(), clave, categoria, descripcion, zonaNombreManual, evidencia?.cid ?? null];
  const datos = new TextEncoder().encode(`vecino-seguro:envio:v1:${JSON.stringify(partes)}`);
  const h = bytesAHex(await crypto.subtle.digest("SHA-256", datos));
  // Con forma de UUID, como los demas ids: la version 8 es la que se calcula.
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-8${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
}
