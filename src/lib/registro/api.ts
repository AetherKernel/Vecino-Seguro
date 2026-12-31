import { LIMITES_ANTISYBIL } from "../antisybil";
import {
  CABECERA_ENVIO,
  LIMITES_API,
  PREFIJO_API,
  type CompletaDesdePorCategoria,
  type Consentimiento,
  type ErrorApi,
  type ReporteDeLista,
  type RespuestaMisDatos,
} from "../api/contrato";
import { aBase64url } from "../codificacion";
import { distanciaMetros, truncarCoordenada } from "../geo";
import type { Identidad, Reporte } from "../tipos";
import {
  fallo,
  type AdaptadorRegistro,
  type FalloRegistro,
  type SolicitudRegistro,
} from "./adaptador";

/**
 * Implementacion `api`: el navegador habla con el backend propio (ADR-105).
 *
 * Vercel reenvia `/api/...` (salvo `/api/auth/...`) al backend, asi que la cookie de
 * sesion de Google llega igual y el servidor deriva de ella quien es el autor: el
 * cliente nunca elige su identidad ni la hora del reporte.
 */

/** Cuanto se espera al servidor antes de decir que no responde. */
const TIMEOUT_MS = 10_000;

/** Tras un cambio propio, durante este rato se pide la lista recien leida y no la que el servidor guarda (ADR-155). */
const CAMBIO_RECIENTE_MS = 10_000;

export interface OpcionesAdaptadorApi {
  /** Inyectable para probar sin red. */
  fetchFn?: typeof fetch;
  ahora?: () => number;
}

/** Un aviso enviado cuya respuesta no llego: pudo publicarse o no (ADR-157). */
interface EnvioPendiente {
  /** Va en `CABECERA_ENVIO`, igual en cada reintento. */
  id: string;
  autor: string;
  solicitud: Omit<SolicitudRegistro, "evidencia">;
  /** Ultimo intento, epoch ms. */
  enviadoEn: number;
}

/** El servidor reviso los limites y dijo que no: el envio no se habia publicado. */
const ENVIO_DESCARTADO: readonly string[] = ["limite_horario", "zona_en_espera"];

const esObjeto = (valor: unknown): valor is Record<string, unknown> =>
  typeof valor === "object" && valor !== null;

/** Desde cuando esta completa cada categoria recortada (ADR-170). `undefined` si el servidor no lo manda o llega mal. */
const leerCortes = (valor: unknown): CompletaDesdePorCategoria | undefined =>
  esObjeto(valor) && !Array.isArray(valor) && Object.values(valor).every((desde) => typeof desde === "number")
    ? (valor as CompletaDesdePorCategoria)
    : undefined;

function esErrorApi(valor: unknown): valor is ErrorApi {
  return (
    esObjeto(valor) &&
    valor.ok === false &&
    typeof valor.codigo === "string" &&
    typeof valor.mensaje === "string"
  );
}

/** El servidor responde con `ReporteDeLista` (o con el comprobante entero, al publicar); la pantalla trabaja con `Reporte`. */
export function reporteDesdeApi(p: ReporteDeLista): Reporte {
  return {
    id: p.id,
    categoria: p.categoria,
    descripcion: p.descripcion,
    coordenada: p.coordenada,
    zonaId: p.zonaId,
    zonaNombre: p.zonaNombre,
    creadoEn: p.creadoEn,
    autorSeudonimo: p.autorSeudonimo,
    contentHash: p.contentHash,
    // El servidor solo guarda el CID: la foto y su miniatura no viajan.
    evidencia: p.evidenciaCid
      ? { cid: p.evidenciaCid, miniatura: null, bytes: 0, simulado: true }
      : null,
    registro: p.registro,
    corroboraciones: p.corroboraciones,
    oculto: p.oculto === true,
    esMio: p.esMio,
    corroboradoPorMi: p.corroboradoPorMi,
    escalamiento: null,
    esSemilla: false,
  };
}

const MENSAJE_SIN_CONEXION =
  "No pudimos comunicarnos con la red de vecinos. Revisa tu conexión e intenta de nuevo.";

const MENSAJE_TARDA = "La red de vecinos está tardando en responder. Intenta de nuevo en un momento.";

const MENSAJE_RESPUESTA_INCOMPLETA =
  "La red de vecinos respondió algo que no entendemos. Intenta de nuevo en un momento.";

function mensajeDeEstado(status: number): string {
  if (status === 401) return "Entra con tu cuenta para hacer esto.";
  if (status === 404) return "Esto ya no está disponible.";
  // El 429 del backend trae su propio mensaje. Sin el, lo pone Cloud Run al quedarse sin instancias (ADR-153):
  // no es culpa de quien llama.
  if (status === 429) return "Hay muchos vecinos conectados a la vez. Intenta de nuevo en un momento.";
  if (status >= 500) return "La red de vecinos tiene un problema ahora mismo. Intenta más tarde.";
  return MENSAJE_RESPUESTA_INCOMPLETA;
}

/** El proxy corto la espera: el servidor pudo terminar igual. */
const SIN_RESPUESTA_DEL_SERVIDOR: readonly number[] = [502, 504];

const enDuda = (f: FalloRegistro): FalloRegistro => ({ ...f, sinRespuesta: true });

const esConsentimiento = (valor: unknown): valor is Consentimiento =>
  esObjeto(valor) &&
  typeof valor.versionTerminos === "string" &&
  typeof valor.aceptadoEn === "number" &&
  typeof valor.notificaciones === "boolean" &&
  typeof valor.correoNovedades === "boolean";

export function crearAdaptadorApi(opciones: OpcionesAdaptadorApi = {}): AdaptadorRegistro {
  const ahora = opciones.ahora ?? (() => Date.now());
  const llamar: typeof fetch = opciones.fetchFn ?? ((...args) => fetch(...args));

  let ultimoCambio = Number.NEGATIVE_INFINITY;
  let pendiente: EnvioPendiente | null = null;
  /** La ultima lista completa y su version, para no volver a bajarla si sigue igual (ADR-164). */
  let ultimaLista: {
    version: string;
    reportes: Reporte[];
    completaDesde: number | null | undefined;
    completaDesdePorCategoria: CompletaDesdePorCategoria | undefined;
  } | null = null;

  /**
   * El envio pendiente, si este aviso es ese mismo. Tiene que decir lo mismo, salir de cerca y ser reciente: dos avisos
   * sin texto en sitios distintos son dos avisos, y dar el segundo por publicado lo perderia. Pasados los 15 minutos
   * de espera por zona, repetirlo ya es publicar otro.
   */
  function pendienteDe(solicitud: EnvioPendiente["solicitud"], { direccion }: Identidad): EnvioPendiente | null {
    if (pendiente?.autor !== direccion) return null;
    if (ahora() - pendiente.enviadoEn >= LIMITES_ANTISYBIL.esperaMismaZonaMs) return null;
    const previa = pendiente.solicitud;
    const igual =
      previa.categoria === solicitud.categoria &&
      previa.descripcion === solicitud.descripcion &&
      previa.zonaNombreManual === solicitud.zonaNombreManual &&
      distanciaMetros(previa.coordenada, solicitud.coordenada) <= LIMITES_ANTISYBIL.radioCorroboracionM;
    return igual ? pendiente : null;
  }

  /** Una llamada: devuelve el cuerpo JSON si el servidor dijo `ok: true`, o el fallo. */
  async function pedir(
    metodo: "GET" | "POST" | "PUT" | "DELETE",
    ruta: string,
    cuerpo?: unknown,
    cabeceras?: Record<string, string>,
  ): Promise<{ ok: true; datos: Record<string, unknown> } | FalloRegistro> {
    let respuesta: Response;
    try {
      respuesta = await llamar(`${PREFIJO_API}${ruta}`, {
        method: metodo,
        headers: cuerpo === undefined ? undefined : { "content-type": "application/json", ...cabeceras },
        body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (error) {
      // Sin red o servidor caido. Si solo se acabo el tiempo, la conexion del vecino no es el problema.
      const tarda = error instanceof Error && error.name === "TimeoutError";
      return enDuda(fallo("sin_conexion", tarda ? MENSAJE_TARDA : MENSAJE_SIN_CONEXION));
    } finally {
      // Tambien si fallo: la respuesta pudo perderse con el cambio ya hecho.
      if (metodo !== "GET") ultimoCambio = ahora();
    }

    let datos: unknown = null;
    try {
      datos = await respuesta.json();
    } catch {
      // Respuesta que no es JSON (por ejemplo, la pagina 404 de Next sin backend).
    }

    if (esErrorApi(datos)) {
      return fallo(datos.codigo, datos.mensaje, datos.proximoPermitidoEn ?? null);
    }
    if (!respuesta.ok) {
      const codigo = respuesta.status === 401 ? "no_autenticado" : "sin_conexion";
      const f = fallo(codigo, mensajeDeEstado(respuesta.status));
      return SIN_RESPUESTA_DEL_SERVIDOR.includes(respuesta.status) ? enDuda(f) : f;
    }
    if (!esObjeto(datos) || datos.ok !== true) return incompleto();
    return { ok: true, datos };
  }

  const incompleto = () => enDuda(fallo("sin_conexion", MENSAJE_RESPUESTA_INCOMPLETA));

  const leerReporte = (valor: unknown): Reporte | null =>
    esObjeto(valor) && typeof valor.id === "string" && esObjeto(valor.registro)
      ? reporteDesdeApi(valor as unknown as ReporteDeLista)
      : null;

  return {
    id: "api",
    simulado: false,
    explicacion:
      "Tus avisos se guardan en la red de vecinos y los ven los demás. Puedes borrarlos cuando quieras.",

    async listarReportes() {
      const desde = ahora() - LIMITES_API.ventanaListadoMaxMs;
      const reciente = ahora() - ultimoCambio < CAMBIO_RECIENTE_MS ? "&reciente=1" : "";
      // «Sin cambios» habla de la lista que se nombro al preguntar, aunque mientras tanto haya llegado otra.
      const previa = ultimaLista;
      const version = previa ? `&version=${encodeURIComponent(previa.version)}` : "";
      const r = await pedir("GET", `/reportes?desde=${desde}&limite=${LIMITES_API.listadoMax}${version}${reciente}`);
      if (!r.ok) return r;
      // Una copia, no la misma lista: con la misma, React no vuelve a dibujar y «hace 5 min» y el filtro de «24 h» se quedan viejos.
      if (previa && r.datos.sinCambios === true) {
        const { completaDesde, completaDesdePorCategoria } = previa;
        return { ok: true, reportes: [...previa.reportes], completaDesde, completaDesdePorCategoria };
      }
      const { reportes } = r.datos;
      const completaDesde =
        typeof r.datos.completaDesde === "number" || r.datos.completaDesde === null ? r.datos.completaDesde : undefined;
      const completaDesdePorCategoria = leerCortes(r.datos.completaDesdePorCategoria);
      if (!Array.isArray(reportes)) return incompleto();
      const validos = reportes.map(leerReporte).filter((x): x is Reporte => x !== null);
      // Un servidor anterior no manda version: se sigue bajando entera.
      ultimaLista =
        typeof r.datos.version === "string"
          ? { version: r.datos.version, reportes: validos, completaDesde, completaDesdePorCategoria }
          : null;
      return { ok: true, reportes: validos, completaDesde, completaDesdePorCategoria };
    },

    esReintento: (solicitud, identidad) => pendienteDe(solicitud, identidad) !== null,

    async publicarReporte(solicitud: SolicitudRegistro, identidad: Identidad) {
      // La miniatura se queda en el telefono: el contrato no la admite.
      const { categoria, descripcion, coordenada, zonaNombreManual, evidencia } = solicitud;
      const envio: EnvioPendiente = {
        id: pendienteDe(solicitud, identidad)?.id ?? aBase64url(crypto.getRandomValues(new Uint8Array(16))),
        autor: identidad.direccion,
        solicitud: { categoria, descripcion, coordenada, zonaNombreManual },
        enviadoEn: ahora(),
      };
      // Se anota antes de enviar: si la persona lo manda otra vez mientras tanto, es el mismo envio.
      pendiente = envio;
      const resuelto = () => {
        if (pendiente?.id === envio.id) pendiente = null;
      };
      const r = await pedir(
        "POST",
        "/reportes",
        { categoria, descripcion, coordenada, zonaNombreManual, evidencia },
        { [CABECERA_ENVIO]: envio.id },
      );
      if (!r.ok) {
        if (ENVIO_DESCARTADO.includes(r.codigo)) resuelto();
        return r;
      }
      const reporte = leerReporte(r.datos.reporte);
      if (!reporte) return incompleto();
      resuelto();
      const corroboro = Array.isArray(r.datos.corroboro)
        ? r.datos.corroboro.filter((id): id is string => typeof id === "string")
        : [];
      return { ok: true, reporte, corroboro };
    },

    async corroborar(idReporte, ubicacion) {
      const r = await pedir(
        "POST",
        `/reportes/${encodeURIComponent(idReporte)}/corroboraciones`,
        // ADR-115: la posicion exacta no sale del dispositivo.
        { ubicacion: ubicacion ? truncarCoordenada(ubicacion) : null },
      );
      if (!r.ok) return r;
      const reporte = leerReporte(r.datos.reporte);
      return reporte ? { ok: true, reporte } : incompleto();
    },

    async borrarReporte(idReporte) {
      const r = await pedir("DELETE", `/reportes/${encodeURIComponent(idReporte)}`);
      return r.ok ? { ok: true } : r;
    },

    async denunciar(idReporte, solicitud) {
      const r = await pedir(
        "POST",
        `/reportes/${encodeURIComponent(idReporte)}/denuncias`,
        { motivo: solicitud.motivo, detalle: solicitud.detalle },
      );
      return r.ok ? { ok: true, oculto: r.datos.oculto === true } : r;
    },

    async consentimiento() {
      const r = await pedir("GET", "/consentimiento");
      if (!r.ok) return r;
      const { consentimiento } = r.datos;
      if (consentimiento === null) return { ok: true, consentimiento };
      return esConsentimiento(consentimiento) ? { ok: true, consentimiento } : incompleto();
    },

    async guardarConsentimiento(solicitud) {
      const r = await pedir("PUT", "/consentimiento", solicitud);
      if (!r.ok) return r;
      const { consentimiento } = r.datos;
      return esConsentimiento(consentimiento) ? { ok: true, consentimiento } : incompleto();
    },

    async misDatos() {
      const r = await pedir("GET", "/mis-datos");
      if (!r.ok) return r;
      const { autorSeudonimo, reportes, corroboraciones, denuncias } = r.datos;
      if (
        typeof autorSeudonimo !== "string" ||
        !Array.isArray(reportes) ||
        !Array.isArray(corroboraciones) ||
        !Array.isArray(denuncias)
      ) {
        return incompleto();
      }
      const datos = r.datos as unknown as RespuestaMisDatos;
      return { ok: true, datos };
    },

    async borrarMisDatos() {
      const r = await pedir("DELETE", "/mis-datos");
      if (!r.ok) return r;
      const { reportesBorrados, corroboracionesBorradas } = r.datos;
      if (typeof reportesBorrados !== "number" || typeof corroboracionesBorradas !== "number") {
        return incompleto();
      }
      return { ok: true, reportesBorrados, corroboracionesBorradas };
    },
  };
}
