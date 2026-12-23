import { distanciaMetros } from "./geo";
import type { Coordenada, IdCategoria } from "./tipos";

/**
 * Politica anti-Sybil.
 *
 * Esta es la regla que aplica el servidor (ADR-002, ADR-105): el backend importa estas
 * funciones puras y no las reescribe. El cliente las usa para avisar antes de subir
 * nada; el servidor revalida con todos los reportes de la red y tiene la ultima palabra.
 * Los tests de `antisybil.test.ts` describen los casos limite.
 *
 * Que problema resuelve: que nadie pueda inundar la red ni confirmar un hecho sin haber
 * estado ahi. Se limita la frecuencia por cuenta y por zona, y la corroboracion exige que
 * otro vecino coincida cerca y a tiempo (ADR-014). No hay puntos ni premios (ADR-109):
 * un aviso muestra cuántos vecinos lo confirmaron.
 */

export const LIMITES_ANTISYBIL = {
  /** Maximo de reportes de una misma cuenta dentro de la ventana. */
  maxReportesPorVentana: 3,
  /** Ventana del limite por cuenta: 1 hora. */
  ventanaMs: 60 * 60 * 1000,
  /** Espera obligatoria entre dos reportes de la misma cuenta en la misma zona: 15 min. */
  esperaMismaZonaMs: 15 * 60 * 1000,
  /** Radio dentro del cual otro reporte cuenta como corroboracion. */
  radioCorroboracionM: 300,
  /** Ventana temporal para que dos reportes se corroboren entre si: 30 min. */
  ventanaCorroboracionMs: 30 * 60 * 1000,
} as const;

/** Proyeccion minima de un reporte: lo unico que la politica necesita mirar. */
export interface ReporteEvaluable {
  autorDireccion: string;
  zonaId: string;
  categoria: IdCategoria;
  coordenada: Coordenada;
  creadoEn: number;
}

export interface EntradaEvaluacion {
  autorDireccion: string;
  zonaId: string;
  categoria: IdCategoria;
  coordenada: Coordenada;
  /** Instante de referencia. Se pasa siempre: la funcion no lee el reloj. */
  ahora: number;
  /** Reportes ya existentes en la red, propios y ajenos. */
  reportesPrevios: readonly ReporteEvaluable[];
}

export type CodigoEvaluacion = "ok" | "limite_horario" | "zona_en_espera";

export interface ResultadoEvaluacion {
  permitido: boolean;
  codigo: CodigoEvaluacion;
  mensaje: string;
  /** Epoch en el que el autor podra volver a reportar, si fue rechazado. */
  proximoPermitidoEn: number | null;
  /** Direcciones distintas que corroboran este reporte. */
  corroboraciones: string[];
}

const mismaDireccion = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/**
 * Direcciones distintas del autor que reportaron lo mismo, cerca y a tiempo.
 * Es la senal de presencia: coincidir en el espacio y en el minuto con desconocidos.
 */
export function buscarCorroboraciones(entrada: EntradaEvaluacion): string[] {
  const { ahora, autorDireccion, categoria, coordenada, reportesPrevios } = entrada;
  const encontradas = new Set<string>();

  for (const previo of reportesPrevios) {
    if (mismaDireccion(previo.autorDireccion, autorDireccion)) continue;
    if (previo.categoria !== categoria) continue;
    if (ahora - previo.creadoEn > LIMITES_ANTISYBIL.ventanaCorroboracionMs) continue;
    if (previo.creadoEn > ahora) continue;
    if (distanciaMetros(previo.coordenada, coordenada) > LIMITES_ANTISYBIL.radioCorroboracionM) {
      continue;
    }
    encontradas.add(previo.autorDireccion.toLowerCase());
  }

  return [...encontradas];
}

/* --- Corroboracion manual (el boton "Yo tambien lo vi") ---------------------------- */

export type CodigoCorroboracion =
  | "ok"
  | "es_tuyo"
  | "ya_corroboraste"
  | "sin_ubicacion"
  | "demasiado_lejos";

export interface EntradaCorroboracion {
  /** Direccion de quien pulsa el boton. */
  corroborador: string;
  /** Donde esta ahora quien corrobora. null si el navegador no la dio. */
  ubicacionCorroborador: Coordenada | null;
  reporte: {
    autorDireccion: string;
    coordenada: Coordenada;
    corroboraciones: readonly string[];
  };
}

export interface ResultadoCorroboracion {
  permitido: boolean;
  codigo: CodigoCorroboracion;
  mensaje: string;
  /** Distancia medida, en metros. null si no se pudo medir. */
  distanciaM: number | null;
}

/**
 * Decide si alguien puede confirmar el reporte de otro (ADR-041).
 *
 * La corroboracion es la unica senal de presencia que tiene el MVP: es lo que separa
 * "confirmo desde el sofa" de "estuve ahi". Sin la comprobacion de distancia, el boton
 * de confirmar era exactamente el farmeo que ADR-014 dice evitar — cualquiera podia
 * dar por cierto el aviso de un conocido sin moverse de casa.
 *
 * Usa el MISMO radio que la corroboracion automatica entre reportes
 * (`radioCorroboracionM`, 300 m): la regla es una sola, aplicada por dos caminos.
 *
 * Sin ubicacion NO se permite. Es deliberado: si la ausencia de GPS abriera la puerta,
 * bastaria con negar el permiso para saltarse el control.
 *
 * OJO con la precision: la coordenada del reporte esta redondeada a ~110 m (ADR-115) y
 * el GPS del navegador tiene su propio error. Cerca del limite de 300 m la decision es
 * borrosa por construccion. Se acepta: el servidor solo conoce las coordenadas
 * truncadas.
 *
 * Pura: recibe la ubicacion, no la lee de `navigator`.
 */
export function evaluarCorroboracion(entrada: EntradaCorroboracion): ResultadoCorroboracion {
  const { corroborador, ubicacionCorroborador, reporte } = entrada;

  if (mismaDireccion(reporte.autorDireccion, corroborador)) {
    return {
      permitido: false,
      codigo: "es_tuyo",
      mensaje: "Es tu reporte. La corroboración tiene que venir de otro vecino.",
      distanciaM: null,
    };
  }

  if (reporte.corroboraciones.some((d) => mismaDireccion(d, corroborador))) {
    return {
      permitido: false,
      codigo: "ya_corroboraste",
      mensaje: "Ya confirmaste este reporte.",
      distanciaM: null,
    };
  }

  if (!ubicacionCorroborador) {
    return {
      permitido: false,
      codigo: "sin_ubicacion",
      mensaje:
        "Necesitamos tu ubicación para confirmar que estuviste cerca. Activa el permiso de ubicación.",
      distanciaM: null,
    };
  }

  const distanciaM = Math.round(distanciaMetros(ubicacionCorroborador, reporte.coordenada));

  if (distanciaM > LIMITES_ANTISYBIL.radioCorroboracionM) {
    return {
      permitido: false,
      codigo: "demasiado_lejos",
      mensaje: `Estás a ${distanciaM} m del hecho. Solo puede confirmar quien esté a menos de ${LIMITES_ANTISYBIL.radioCorroboracionM} m: es la prueba de que estuviste ahí.`,
      distanciaM,
    };
  }

  return {
    permitido: true,
    codigo: "ok",
    mensaje: `Estás a ${distanciaM} m del hecho.`,
    distanciaM,
  };
}

/**
 * Decide si el reporte entra. Pura: mismo input, mismo output.
 * El orden de las reglas importa — primero el limite duro por cuenta, luego la zona.
 */
export function evaluarReporte(entrada: EntradaEvaluacion): ResultadoEvaluacion {
  const { ahora, autorDireccion, zonaId, reportesPrevios } = entrada;

  const propios = reportesPrevios.filter(
    (r) => mismaDireccion(r.autorDireccion, autorDireccion) && r.creadoEn <= ahora,
  );

  // Regla 1 — frecuencia por cuenta.
  const enVentana = propios.filter((r) => ahora - r.creadoEn < LIMITES_ANTISYBIL.ventanaMs);
  if (enVentana.length >= LIMITES_ANTISYBIL.maxReportesPorVentana) {
    const masAntiguo = Math.min(...enVentana.map((r) => r.creadoEn));
    const mensaje = `Llegaste al límite de ${LIMITES_ANTISYBIL.maxReportesPorVentana} reportes por hora. Es el freno anti-bots.`;
    return {
      permitido: false,
      codigo: "limite_horario",
      mensaje,
      proximoPermitidoEn: masAntiguo + LIMITES_ANTISYBIL.ventanaMs,
      corroboraciones: [],
    };
  }

  // Regla 2 — espera por zona: evita inundar la misma esquina.
  const enZona = propios.filter((r) => r.zonaId === zonaId);
  const ultimoEnZona = enZona.length > 0 ? Math.max(...enZona.map((r) => r.creadoEn)) : null;
  if (ultimoEnZona !== null && ahora - ultimoEnZona < LIMITES_ANTISYBIL.esperaMismaZonaMs) {
    const minutos = Math.ceil(
      (LIMITES_ANTISYBIL.esperaMismaZonaMs - (ahora - ultimoEnZona)) / 60000,
    );
    const mensaje = `Ya reportaste en esta zona hace poco. Puedes volver a reportar aquí en ${minutos} min.`;
    return {
      permitido: false,
      codigo: "zona_en_espera",
      mensaje,
      proximoPermitidoEn: ultimoEnZona + LIMITES_ANTISYBIL.esperaMismaZonaMs,
      corroboraciones: [],
    };
  }

  const corroboraciones = buscarCorroboraciones(entrada);

  return {
    permitido: true,
    codigo: "ok",
    mensaje: "Reporte válido.",
    proximoPermitidoEn: null,
    corroboraciones,
  };
}

/** Texto de la politica para mostrarla al vecino sin que tenga que leer el codigo. */
export function describirPolitica(): string[] {
  return [
    `Máximo ${LIMITES_ANTISYBIL.maxReportesPorVentana} reportes por hora desde la misma cuenta.`,
    `Una misma cuenta espera ${LIMITES_ANTISYBIL.esperaMismaZonaMs / 60000} minutos para volver a reportar en la misma zona.`,
    `Un aviso queda confirmado cuando otro vecino reporta lo mismo a menos de ${LIMITES_ANTISYBIL.radioCorroboracionM} m dentro de ${LIMITES_ANTISYBIL.ventanaCorroboracionMs / 60000} minutos, o pulsa "Yo tambien lo vi" estando ahi.`,
    "No hay puntos ni premios: cada aviso muestra cuántos vecinos lo confirmaron.",
  ];
}
