/**
 * Puente con la autoridad (ADR-010), mudado desde la ruta de Next.js con el mismo cuerpo
 * de entrada y de salida.
 *
 * El destino es simulado mientras no haya convenio con ningun municipio, pero el contrato
 * de integracion es real: valida el payload, emite un folio y, si hay
 * ESCALATION_WEBHOOK_URL, lo reenvia de verdad. Lo que se envia NO incluye identidad:
 * hash del reporte, categoria, zona y coordenada ya truncada.
 */

/**
 * Interruptor del aviso a la autoridad (ADR-116). Con `false` la ruta responde 410 antes de leer
 * el cuerpo, aunque haya ESCALATION_WEBHOOK_URL: no hay convenio con ninguna autoridad y el envío
 * movía datos sin entregarlos a nadie. Es el mismo interruptor que apagó la ruta de Next.js en
 * main; encenderlo es una decisión nueva, con convenio.
 */
export const AVISO_A_AUTORIDAD_ACTIVO: boolean = false;

/** Si el canal de la autoridad no responde en 4 s, se corta y se devuelve el respaldo. */
const TIMEOUT_WEBHOOK_MS = 4000;

const DESTINOS = new Set(["serenazgo", "policia", "ambulancia"]);

const ETIQUETA_DESTINO: Record<string, string> = {
  serenazgo: "Central de serenazgo del distrito",
  policia: "Comisaria de la jurisdiccion",
  ambulancia: "Central de emergencias medicas",
};

export interface CuerpoEscalamiento {
  contentHash: string;
  categoria: string;
  destino: string;
  coordenada: { lat: number; lng: number };
  zonaNombre: string;
  cid: string | null;
}

export function validarEscalamiento(datos: unknown): CuerpoEscalamiento | null {
  if (typeof datos !== "object" || datos === null) return null;
  const d = datos as Record<string, unknown>;

  const coordenada = d.coordenada as { lat?: unknown; lng?: unknown } | undefined;
  if (
    typeof d.contentHash !== "string" ||
    !/^0x[0-9a-f]{64}$/i.test(d.contentHash) ||
    typeof d.categoria !== "string" ||
    typeof d.destino !== "string" ||
    !DESTINOS.has(d.destino) ||
    typeof coordenada !== "object" ||
    coordenada === null ||
    typeof coordenada.lat !== "number" ||
    typeof coordenada.lng !== "number" ||
    !Number.isFinite(coordenada.lat) ||
    !Number.isFinite(coordenada.lng)
  ) {
    return null;
  }

  return {
    contentHash: d.contentHash,
    categoria: d.categoria.slice(0, 64),
    destino: d.destino,
    coordenada: { lat: coordenada.lat, lng: coordenada.lng },
    zonaNombre: typeof d.zonaNombre === "string" ? d.zonaNombre.slice(0, 120) : "Zona sin referencia",
    cid: typeof d.cid === "string" ? d.cid.slice(0, 128) : null,
  };
}

/** Folio derivado del hash del reporte: el mismo reporte no genera dos folios. */
function generarFolio(contentHash: string, ahora: number): string {
  const fecha = new Date(ahora).toISOString().slice(0, 10).replace(/-/g, "");
  return `VS-${fecha}-${contentHash.slice(2, 8).toUpperCase()}`;
}

export async function escalar(
  cuerpo: CuerpoEscalamiento,
  opciones: { ahora: number; webhook: string | null; peticion: typeof fetch },
): Promise<Record<string, unknown>> {
  const { ahora, webhook, peticion } = opciones;
  const folio = generarFolio(cuerpo.contentHash, ahora);
  const etiqueta = ETIQUETA_DESTINO[cuerpo.destino] ?? cuerpo.destino;

  // Payload exacto que recibiria el municipio. Sin identidad del reportante.
  const aviso = {
    folio,
    origen: "vecino-seguro",
    destino: cuerpo.destino,
    categoria: cuerpo.categoria,
    zona: cuerpo.zonaNombre,
    coordenada: cuerpo.coordenada,
    evidenciaCid: cuerpo.cid,
    // Nombre heredado del contrato con el municipio: ya no hay cadena, es el hash del contenido.
    pruebaOnChain: cuerpo.contentHash,
    emitidoEn: new Date(ahora).toISOString(),
  };

  if (webhook) {
    try {
      const respuesta = await peticion(webhook, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(aviso),
        signal: AbortSignal.timeout(TIMEOUT_WEBHOOK_MS),
      });
      return {
        folio,
        simulado: false,
        aceptado: respuesta.ok,
        mensaje: respuesta.ok
          ? `Aviso entregado a ${etiqueta}.`
          : "El canal de la autoridad no respondio. El reporte sigue publicado en la red vecinal.",
        aviso,
      };
    } catch {
      return {
        folio,
        simulado: false,
        aceptado: false,
        mensaje: "No se pudo contactar al canal de la autoridad. El reporte sigue en la red vecinal.",
        aviso,
      };
    }
  }

  return {
    folio,
    simulado: true,
    aceptado: true,
    mensaje: `Aviso preparado para ${etiqueta}. Sin convenio municipal activo, el envio es simulado.`,
    aviso,
  };
}
