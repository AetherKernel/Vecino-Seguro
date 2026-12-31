import type { Consentimiento, MotivoDenuncia, ReciboRegistro } from "../api/contrato";
import type { Reporte } from "../tipos";
import { CABEZA_INICIAL, HASH_ANTERIOR_INICIAL, type CabezaRegistro } from "./cadena-local";

/**
 * Lo que la implementacion `simulado` guarda en el dispositivo.
 *
 * A diferencia de `Reporte`, aqui si hay direcciones: sin servidor, el dispositivo es
 * quien sabe quien es cada autor y quien corroboro. Nada de esto sale del telefono.
 */
export interface ReporteLocal
  extends Omit<Reporte, "esMio" | "corroboradoPorMi" | "corroboraciones" | "oculto"> {
  registro: ReciboRegistro;
  autorDireccion: string;
  /** Direcciones de otros vecinos que confirmaron el hecho. */
  corroboradores: string[];
  /** "Reportar este aviso" hechos desde este dispositivo (ADR-108). */
  denuncias?: DenunciaLocal[];
}

export interface DenunciaLocal {
  direccion: string;
  motivo: MotivoDenuncia;
  detalle: string | null;
  creadoEn: number;
}

export interface EstadoLocal {
  reportes: ReporteLocal[];
  cabeza: CabezaRegistro;
  /** Lo aceptado por cada persona que uso este dispositivo, por direccion en minusculas. */
  consentimientos?: Record<string, Consentimiento>;
}

/** Donde vive el estado local. Se inyecta para poder probar sin navegador. */
export interface AlmacenLocal {
  cargar(): EstadoLocal | null;
  guardar(estado: EstadoLocal): void;
  limpiar(): void;
}

export const CLAVE_V2 = "vecino-seguro:registro-local:v2";
/** Clave anterior: una lista de reportes con recibo de cadena (ADR-009). */
const CLAVE_V1 = "vecino-seguro:reportes:v1";

const esObjeto = (valor: unknown): valor is Record<string, unknown> =>
  typeof valor === "object" && valor !== null;

function leerJson(texto: string): unknown {
  try {
    return JSON.parse(texto);
  } catch {
    return null;
  }
}

function esRecibo(valor: unknown): valor is ReciboRegistro {
  return (
    esObjeto(valor) &&
    typeof valor.secuencia === "number" &&
    typeof valor.hashEntrada === "string" &&
    typeof valor.hashAnterior === "string"
  );
}

function esReporteLocal(valor: unknown): valor is ReporteLocal {
  return (
    esObjeto(valor) &&
    typeof valor.id === "string" &&
    typeof valor.categoria === "string" &&
    typeof valor.contentHash === "string" &&
    typeof valor.creadoEn === "number" &&
    typeof valor.autorDireccion === "string" &&
    esObjeto(valor.coordenada) &&
    esRecibo(valor.registro) &&
    Array.isArray(valor.corroboradores)
  );
}

/**
 * Reportes guardados antes del retiro de la cadena publica (ADR-104): traian un recibo de transaccion y la
 * lista de direcciones que corroboraron. Se conservan y se les da un recibo de registro
 * local, en el orden en que se publicaron, a continuacion de `desde`.
 */
export function migrarReportesAnteriores(
  bruto: unknown,
  desde: CabezaRegistro = CABEZA_INICIAL,
): EstadoLocal | null {
  if (!Array.isArray(bruto)) return null;

  const viejos = bruto
    .filter(
      (v): v is Record<string, unknown> =>
        esObjeto(v) &&
        typeof v.id === "string" &&
        typeof v.categoria === "string" &&
        typeof v.contentHash === "string" &&
        typeof v.creadoEn === "number" &&
        typeof v.autorDireccion === "string" &&
        esObjeto(v.coordenada),
    )
    .sort((a, b) => Number(a.creadoEn) - Number(b.creadoEn));

  let cabeza: CabezaRegistro = desde;
  const reportes: ReporteLocal[] = [];

  for (const v of viejos) {
    const registro: ReciboRegistro = {
      secuencia: cabeza.secuencia + 1,
      hashEntrada: String(v.contentHash),
      hashAnterior: cabeza.secuencia === 0 ? HASH_ANTERIOR_INICIAL : cabeza.hashEntrada,
      registradoEn: Number(v.creadoEn),
      simulado: true,
    };
    cabeza = { secuencia: registro.secuencia, hashEntrada: registro.hashEntrada };
    // Se copian solo los campos que siguen existiendo: `cadena` y `estadoAnclaje` se van.
    const candidato = {
      id: v.id,
      categoria: v.categoria,
      descripcion: v.descripcion,
      coordenada: v.coordenada,
      zonaId: v.zonaId,
      zonaNombre: v.zonaNombre,
      creadoEn: v.creadoEn,
      autorSeudonimo: v.autorSeudonimo,
      autorDireccion: v.autorDireccion,
      contentHash: v.contentHash,
      evidencia: v.evidencia ?? null,
      registro,
      corroboradores: Array.isArray(v.corroboraciones) ? v.corroboraciones : [],
      escalamiento: v.escalamiento ?? null,
      esSemilla: v.esSemilla === true,
    };
    if (esReporteLocal(candidato)) reportes.push(candidato);
  }

  return { reportes, cabeza };
}

/**
 * Lo que sigue siendo de otras personas en un teléfono compartido, o `null` si no queda nada: ni lo
 * de `propias` (la cuenta y el alias local de quien borra) ni los avisos sembrados de demostración.
 */
export function soloLoAjeno(
  estado: EstadoLocal | null,
  propias: readonly (string | null | undefined)[],
): EstadoLocal | null {
  if (!estado) return null;
  const mias = new Set(propias.flatMap((d) => (d ? [d.toLowerCase()] : [])));
  const ajena = (direccion: string) => !mias.has(direccion.toLowerCase());
  const reportes = estado.reportes
    .filter((r) => !r.esSemilla && ajena(r.autorDireccion))
    .map((r) => ({
      ...r,
      corroboradores: r.corroboradores.filter(ajena),
      denuncias: r.denuncias?.filter((d) => ajena(d.direccion)),
    }));
  if (reportes.length === 0) return null;
  return {
    reportes,
    cabeza: estado.cabeza,
    consentimientos: Object.fromEntries(
      Object.entries(estado.consentimientos ?? {}).filter(([direccion]) => ajena(direccion)),
    ),
  };
}

/**
 * Lo contrario: los reportes de quien pregunta. Con el modo `api` nadie los lee ya, así que la
 * pantalla de Cuenta tiene que decir que siguen en el teléfono.
 */
export function soloLoPropio(
  estado: EstadoLocal | null,
  propias: readonly (string | null | undefined)[],
): ReporteLocal[] {
  const mias = new Set(propias.flatMap((d) => (d ? [d.toLowerCase()] : [])));
  return (estado?.reportes ?? []).filter((r) => !r.esSemilla && mias.has(r.autorDireccion.toLowerCase()));
}

/**
 * Suma a `estado` los avisos de la clave anterior que no tiene. La version anterior de la app (`main`
 * antes del 26 de diciembre) solo lee y escribe esa clave: si se vuelve a ella con un Instant Rollback y
 * alguien publica, su aviso queda ahi. Sin esto, el siguiente `guardar()` lo borraria.
 *
 * No revive lo borrado: `guardar()` quita la clave anterior, asi que lo que esta en ella se publico
 * despues del ultimo guardado de esta version.
 */
export function unirReportesAnteriores(estado: EstadoLocal, brutoAnterior: unknown): EstadoLocal {
  if (!Array.isArray(brutoAnterior)) return estado;
  const ids = new Set(estado.reportes.map((r) => r.id));
  const faltan = brutoAnterior.filter((v) => !(esObjeto(v) && typeof v.id === "string" && ids.has(v.id)));
  const migrados = migrarReportesAnteriores(faltan, estado.cabeza);
  if (!migrados || migrados.reportes.length === 0) return estado;
  return { ...estado, reportes: [...migrados.reportes, ...estado.reportes], cabeza: migrados.cabeza };
}

const SIN_GUARDAR = "[vecino-seguro] no se pudo guardar en el dispositivo";

/** Almacen real: localStorage. Si no hay (modo privado, servidor), la sesion sigue en memoria. */
export function crearAlmacenNavegador(): AlmacenLocal {
  return {
    cargar() {
      if (typeof window === "undefined") return null;
      try {
        const bruto = window.localStorage.getItem(CLAVE_V2);
        const anterior = window.localStorage.getItem(CLAVE_V1);
        if (bruto) {
          const parseado: unknown = JSON.parse(bruto);
          if (esObjeto(parseado) && Array.isArray(parseado.reportes) && esObjeto(parseado.cabeza)) {
            const cabeza = parseado.cabeza;
            const actual: EstadoLocal = {
              reportes: parseado.reportes.filter(esReporteLocal),
              cabeza:
                typeof cabeza.secuencia === "number" && typeof cabeza.hashEntrada === "string"
                  ? { secuencia: cabeza.secuencia, hashEntrada: cabeza.hashEntrada }
                  : CABEZA_INICIAL,
              consentimientos: esObjeto(parseado.consentimientos)
                ? (parseado.consentimientos as Record<string, Consentimiento>)
                : {},
            };
            return anterior ? unirReportesAnteriores(actual, leerJson(anterior)) : actual;
          }
        }
        return anterior ? migrarReportesAnteriores(JSON.parse(anterior)) : null;
      } catch {
        return null;
      }
    },

    guardar(estado) {
      if (typeof window === "undefined") return;
      const texto = JSON.stringify(estado);
      let almacen: Storage;
      try {
        // Con el almacenamiento bloqueado, ya leer `localStorage` lanza un error.
        almacen = window.localStorage;
      } catch {
        console.warn(SIN_GUARDAR);
        return;
      }
      try {
        almacen.setItem(CLAVE_V2, texto);
        almacen.removeItem(CLAVE_V1);
        return;
      } catch {
        // Sigue abajo: puede que la clave anterior ocupe el espacio que falta.
      }
      // Con muchas fotos, la clave anterior y la nueva juntas pueden no caber. Lo de la anterior ya esta
      // en `estado` (cargar() lo unio), asi que se quita para hacer sitio y se repone si ni asi cabe.
      let anterior: string | null = null;
      try {
        anterior = almacen.getItem(CLAVE_V1);
        if (anterior !== null) {
          almacen.removeItem(CLAVE_V1);
          almacen.setItem(CLAVE_V2, texto);
          return;
        }
      } catch {
        if (anterior !== null) {
          try {
            almacen.setItem(CLAVE_V1, anterior);
          } catch {
            // No deberia pasar: ocupaba ese mismo espacio hace un momento.
          }
        }
      }
      // Cuota llena o modo privado: la sesion sigue en memoria.
      console.warn(SIN_GUARDAR);
    },

    limpiar() {
      if (typeof window === "undefined") return;
      try {
        window.localStorage.removeItem(CLAVE_V2);
        window.localStorage.removeItem(CLAVE_V1);
      } catch {
        // sin almacenamiento: nada que limpiar
      }
    },
  };
}
