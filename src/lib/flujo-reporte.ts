import { evaluarReporte, LIMITES_ANTISYBIL, type ReporteEvaluable } from "./antisybil";
import type { EnvioHecho } from "./envio";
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
  /** `clave` de un envío que quedó sin respuesta: lo demás va tal cual salió esa vez (ADR-157). */
  envio?: string;
}

/** Lo que manda la pantalla: quién es y qué avisos conoce los pone la app. */
export type AvisoAEnviar = Omit<SolicitudReporte, "identidad" | "reportesPrevios">;

export type ResultadoFlujo =
  | {
      ok: true;
      reporte: Reporte;
      corroboro: string[];
      /** No es la respuesta de un envío: se reconoció en la lista el aviso que estaba en duda. */
      yaHabiaSalido?: true;
    }
  | {
      ok: false;
      codigo: CodigoFalloRegistro | "error";
      mensaje: string;
      proximoPermitidoEn: number | null;
      /** Se envió y no llegó respuesta: pudo publicarse. */
      envio?: EnvioHecho;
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
  if (!evaluacion.permitido && solicitud.envio === undefined) {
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
        ...(solicitud.envio === undefined ? {} : { envio: solicitud.envio }),
      },
      solicitud.identidad,
    );

    if (!resultado.ok) {
      return {
        ok: false,
        codigo: resultado.codigo,
        mensaje: resultado.mensaje,
        proximoPermitidoEn: resultado.proximoPermitidoEn,
        ...(resultado.envio ? { envio: resultado.envio } : {}),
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

/** Un envío que quedó sin respuesta: pudo publicarse. Solo en memoria. */
export interface EnvioEnDuda extends EnvioHecho {
  /** Hasta esta hora se puede repetir tal cual. Después, el aviso ya no cuenta lo que pasa ahora. */
  hasta: number;
  /** Lo que decía, para saber si lo que hay en pantalla sigue siendo ese mismo. */
  aviso: Pick<AvisoAEnviar, "categoria" | "descripcion" | "archivo">;
  /** Dónde se mandó, ya redondeado. Se olvida al llegar `hasta`. */
  lugar: { coordenada: Coordenada; zonaNombreManual: string | null } | null;
  /** Su aviso ya apareció en la lista: sí salió. */
  salio: Reporte | null;
}

/**
 * Qué queda en duda tras un envío. Solo la aclara la respuesta de que se publicó: un fallo, aunque sea un límite, no
 * demuestra que el envío anterior no salió; «Ya reportaste en esta zona» puede venir justo de ese aviso.
 */
export function dudaTrasEnviar(
  previa: EnvioEnDuda | null,
  res: ResultadoFlujo,
  enviado: AvisoAEnviar,
  enviadoEn: number,
): EnvioEnDuda | null {
  if (res.ok) return null;
  if (!res.envio) return previa;
  const { categoria, descripcion, archivo, coordenada, zonaNombreManual } = enviado;
  return {
    ...res.envio,
    hasta: enviadoEn + LIMITES_ANTISYBIL.esperaMismaZonaMs,
    aviso: { categoria, descripcion, archivo },
    lugar: { coordenada: truncarCoordenada(coordenada), zonaNombreManual: zonaNombreManual ?? null },
    salio: null,
  };
}

/** ¿Lo que hay en pantalla dice lo mismo que se mandó? */
export const diceLoMismo = (
  { aviso }: EnvioEnDuda,
  pantalla: { categoria: IdCategoria | null; descripcion: string; archivo: File | null },
): boolean =>
  aviso.categoria === pantalla.categoria &&
  aviso.descripcion.trim() === pantalla.descripcion.trim() &&
  aviso.archivo === pantalla.archivo;

/** El mismo envío, tal cual salió, esté donde esté la persona; null si ya pasó su hora. */
export const envioParaRepetir = (duda: EnvioEnDuda | null, ahora: number): AvisoAEnviar | null =>
  duda?.lugar && ahora < duda.hasta ? { ...duda.aviso, ...duda.lugar, envio: duda.clave } : null;

/**
 * Qué hacer con un aviso que quizá salió. A tiempo, comprobarlo no publica otro. Pasada la hora, mandarlo otra vez
 * publica otro, así que pide mirar antes (V2-142).
 */
export function textoEnvioEnDuda(hasta: number, boton: string, ahora: number): string {
  if (ahora >= hasta)
    return `Puede que tu aviso ya haya salido. Antes de tocar «${boton}», búscalo en el Mapa: si lo mandas otra vez, puede salir dos veces.`;
  const hora = new Intl.DateTimeFormat("es-PE", { hour: "2-digit", minute: "2-digit", hour12: false }).format(hasta);
  return `Puede que tu aviso ya haya salido. Toca «${boton}» antes de las ${hora} para saberlo: no sale dos veces, aunque ya no estés ahí.`;
}

/** Con un envío en duda y otra cosa en pantalla: eso sería otro aviso, y no se promete nada del primero. */
export const TEXTO_ES_OTRO_AVISO =
  "Cambiaste el aviso: si lo publicas, sale como otro. El que mandaste antes puede haber salido ya.";

export const TEXTO_SI_SALIO = "Tu aviso sí salió. No hace falta mandarlo otra vez.";

export const TEXTO_SALIO_EL_ANTERIOR = "El aviso que mandaste antes sí salió. Este sería otro.";

/** «Empezar de nuevo» con un envío en duda: eso no toca la red, y hay que decir dónde se borra lo publicado. */
export const TEXTO_BORRAR_EN_DUDA =
  "Se borra solo de aquí y no se puede recuperar. Si el aviso que mandaste ya salió, sigue publicado: bórralo en Cuenta, en «Tus avisos».";

export const TEXTO_BORRAR_Y_SI_SALIO =
  "Se borra solo lo escrito aquí. El aviso que mandaste ya está publicado y ahí sigue: bórralo en Cuenta, en «Tus avisos».";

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
