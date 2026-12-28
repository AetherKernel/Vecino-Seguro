import { evaluarReporte, LIMITES_ANTISYBIL, type ReporteEvaluable } from "./antisybil";
import { truncarCoordenada, zonaIdDe } from "./geo";
import type { Lado } from "./pestanas";
import type { AdaptadorRegistro, CodigoFalloRegistro } from "./registro";
import type { AdaptadorEvidencia } from "./storage";
import type { Coordenada, Evidencia, IdCategoria, Identidad, Reporte } from "./tipos";

/**
 * Orquestador del reporte: la tuberia completa, en un solo lugar y sin React.
 *
 *   validar -> subir evidencia -> guardar en el registro
 *
 * Recibe los adaptadores por parametro, asi que se puede ejecutar en un test sin
 * navegador y sin servidor. La UI solo se suscribe a `onEtapa` para mostrar en que
 * paso va — y esas etapas son las reales, no una animacion decorativa.
 */

export type EtapaFlujo = "validando" | "subiendo_evidencia" | "guardando" | "listo";

export interface DependenciasFlujo {
  registro: AdaptadorRegistro;
  evidencia: AdaptadorEvidencia;
  ahora: () => number;
}

export interface SolicitudReporte {
  categoria: IdCategoria;
  descripcion: string;
  /** Coordenada cruda del GPS. Se trunca aqui, antes de cualquier otra cosa. */
  coordenada: Coordenada;
  archivo: File | null;
  identidad: Identidad;
  /** Reportes que la pantalla ya conoce: sirven para avisar antes de subir nada. */
  reportesPrevios: readonly Reporte[];
  /**
   * Distrito elegido a mano por el vecino cuando la deteccion automatica se equivoca
   * (ADR-020). Solo cambia la ETIQUETA que se muestra y se envia a la autoridad.
   * `zonaId`, que es lo que usa la politica anti-Sybil, se sigue derivando de la
   * coordenada: si fuera editable, seria un modo trivial de saltarse el limite por zona.
   */
  zonaNombreManual?: string | null;
}

export type ResultadoFlujo =
  | { ok: true; reporte: Reporte; corroboro: string[] }
  | {
      ok: false;
      codigo: CodigoFalloRegistro | "error";
      mensaje: string;
      proximoPermitidoEn: number | null;
      /** Se envió y no llegó respuesta: pudo publicarse. */
      sinRespuesta?: true;
    };

/**
 * De `Reporte` (que no lleva direcciones) a lo que la politica necesita mirar. Quien
 * escribio cada reporte se distingue por `esMio`; los ajenos, por su alias.
 */
const aEvaluable = (r: Reporte, identidad: Identidad): ReporteEvaluable => ({
  autorDireccion: r.esMio ? identidad.direccion : `alias:${r.autorSeudonimo}`,
  zonaId: r.zonaId,
  categoria: r.categoria,
  coordenada: r.coordenada,
  creadoEn: r.creadoEn,
});

export async function crearReporte(
  solicitud: SolicitudReporte,
  deps: DependenciasFlujo,
  onEtapa: (etapa: EtapaFlujo) => void = () => {},
): Promise<ResultadoFlujo> {
  const ahora = deps.ahora();
  const coordenada = truncarCoordenada(solicitud.coordenada);
  const aviso = {
    categoria: solicitud.categoria,
    descripcion: solicitud.descripcion.trim(),
    coordenada,
    zonaNombreManual: solicitud.zonaNombreManual?.trim() || null,
  };

  // 1. Revisar los limites ANTES de subir nada. El registro vuelve a revisarlos con lo
  // que sabe de toda la red y tiene la ultima palabra.
  onEtapa("validando");
  const evaluacion = evaluarReporte({
    autorDireccion: solicitud.identidad.direccion,
    zonaId: zonaIdDe(coordenada),
    categoria: solicitud.categoria,
    coordenada,
    ahora,
    reportesPrevios: solicitud.reportesPrevios.map((r) => aEvaluable(r, solicitud.identidad)),
  });

  // Un envio que quedo sin respuesta pudo publicarse y estar ya en esa lista: lo decide el servidor (ADR-157).
  if (!evaluacion.permitido && !deps.registro.esReintento?.(aviso, solicitud.identidad)) {
    return {
      ok: false,
      codigo: evaluacion.codigo === "ok" ? "error" : evaluacion.codigo,
      mensaje: evaluacion.mensaje,
      proximoPermitidoEn: evaluacion.proximoPermitidoEn,
    };
  }

  try {
    // 2. La foto va a IPFS; nunca pasa por un servidor nuestro.
    let evidencia: Evidencia | null = null;
    if (solicitud.archivo) {
      onEtapa("subiendo_evidencia");
      evidencia = await deps.evidencia.subir(solicitud.archivo);
    }

    // 3. El registro guarda el reporte y entrega su comprobante.
    onEtapa("guardando");
    const resultado = await deps.registro.publicarReporte(
      {
        ...aviso,
        evidencia: evidencia ? { cid: evidencia.cid, bytes: evidencia.bytes } : null,
        miniatura: evidencia?.miniatura ?? null,
      },
      solicitud.identidad,
    );

    if (!resultado.ok) {
      return {
        ok: false,
        codigo: resultado.codigo,
        mensaje: resultado.mensaje,
        proximoPermitidoEn: resultado.proximoPermitidoEn,
        ...(resultado.sinRespuesta ? { sinRespuesta: true } : {}),
      };
    }

    onEtapa("listo");

    // El servidor solo guarda el CID: la miniatura de la foto se queda en este telefono.
    const reporte =
      evidencia && resultado.reporte.evidencia
        ? { ...resultado.reporte, evidencia: { ...resultado.reporte.evidencia, miniatura: evidencia.miniatura } }
        : resultado.reporte;

    return { ok: true, reporte, corroboro: resultado.corroboro };
  } catch (error) {
    return {
      ok: false,
      codigo: "error",
      mensaje:
        error instanceof Error
          ? `No se pudo publicar el aviso: ${error.message}`
          : "No se pudo publicar el aviso.",
      proximoPermitidoEn: null,
    };
  }
}

/**
 * Hasta cuándo volver a mandarlo cuenta como el mismo envío (`pendienteDe`, en `registro/api.ts`), o null si no hay
 * ninguno en duda. Un fallo que no aclara nada, como la sesión vencida, deja la duda anterior.
 */
export function dudaTrasEnviar(previa: number | null, res: ResultadoFlujo, enviadoEn: number): number | null {
  if (res.ok || res.codigo === "limite_horario" || res.codigo === "zona_en_espera") return null;
  return res.sinRespuesta ? enviadoEn + LIMITES_ANTISYBIL.esperaMismaZonaMs : previa;
}

/**
 * Qué hacer con un aviso que quizá salió. Solo promete lo que se cumple: a tiempo, igual y cerca. Pasada la hora,
 * mandarlo otra vez publica otro, así que pide mirar antes (V2-142).
 */
export function textoEnvioEnDuda(hasta: number, boton: "Reintentar" | "Publicar aviso", ahora: number): string {
  if (ahora >= hasta)
    return `Puede que tu aviso ya haya salido. Antes de tocar «${boton}», búscalo en el Mapa: si lo mandas otra vez, puede salir dos veces.`;
  const hora = new Intl.DateTimeFormat("es-PE", { hour: "2-digit", minute: "2-digit", hour12: false }).format(hasta);
  const paso =
    boton === "Reintentar"
      ? "Toca «Reintentar» para comprobarlo"
      : "Con la ubicación nueva, toca «Publicar aviso» sin cambiar nada";
  return `Puede que tu aviso ya haya salido. ${paso}: hasta las ${hora}, y sin alejarte, no se publica dos veces.`;
}

/** Los pasos de la pantalla, en orden: de él sale por qué lado entra cada uno. */
const PASOS = ["categoria", "detalle", "enviando", "resultado"] as const;
export type PasoReporte = (typeof PASOS)[number];

export interface AvancePaso {
  paso: PasoReporte;
  /** 0: la pantalla se acaba de abrir y el paso aparece sin moverse. */
  lado: Lado;
  /** Cuántas veces se cambió de paso. */
  cambios: number;
}

/** Adelante, el paso nuevo entra por la derecha; al volver, por la izquierda. */
export function irAlPaso(antes: AvancePaso, paso: PasoReporte): AvancePaso {
  if (paso === antes.paso) return antes;
  const lado = PASOS.indexOf(paso) > PASOS.indexOf(antes.paso) ? 1 : -1;
  return { paso, lado, cambios: antes.cambios + 1 };
}

/** Texto de cada etapa, para la pantalla de progreso. */
export const TEXTO_ETAPA: Record<EtapaFlujo, string> = {
  validando: "Revisando tu aviso",
  subiendo_evidencia: "Subiendo la foto",
  guardando: "Guardando en el registro",
  listo: "Aviso publicado",
};
