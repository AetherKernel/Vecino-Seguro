import type {
  Consentimiento,
  EntradaRegistro,
  MotivoDenuncia,
  ReciboBreve,
  ReciboRegistro,
} from "../../src/lib/api/contrato";
import type { ReporteEvaluable } from "../../src/lib/antisybil";
import type { Coordenada, IdCategoria } from "../../src/lib/tipos";

/**
 * Puerto de persistencia del backend (ADR-105).
 *
 * La capa HTTP (`src/http/`) solo conoce esta interfaz. La implementacion con Postgres
 * vive en `src/db/` y la de memoria para pruebas en `src/pruebas/`. Ninguna de las dos
 * decide reglas de negocio: eso lo hacen las funciones puras de `../../src/lib`
 * (`antisybil.ts`, `geo.ts`, `hash.ts`), que se llaman desde la capa HTTP.
 *
 * Reglas que toda implementacion cumple:
 *  - Las coordenadas llegan ya redondeadas (~110 m). Nunca se guarda una exacta.
 *  - `autorDireccion` es la direccion pseudonima derivada de la cuenta, nunca el correo.
 *  - Insertar un reporte o una corroboracion y agregar su entrada al registro encadenado
 *    es UNA transaccion: o quedan las dos cosas o ninguna.
 *  - Borrar es borrar de verdad (Ley 29733): la fila, sus corroboraciones y la sal de su
 *    compromiso. El registro conserva solo hashes que ya no se pueden asociar a nada.
 *  - Todos los instantes son epoch ms y los fija quien llama (`ahora`), no la base.
 */

/** Reporte guardado, en la forma que necesita la capa HTTP. */
export interface FilaReporte {
  id: string;
  categoria: IdCategoria;
  descripcion: string;
  coordenada: Coordenada;
  zonaId: string;
  zonaNombre: string;
  creadoEn: number;
  autorDireccion: string;
  autorSeudonimo: string;
  contentHash: string;
  evidenciaCid: string | null;
  evidenciaBytes: number | null;
  /** Direcciones pseudonimas de quienes corroboraron. Nunca sale tal cual por la API. */
  corroboradores: string[];
  /** Oculto por denuncias hasta revision (ADR-108). */
  oculto: boolean;
  registro: ReciboRegistro;
}

export type NuevoReporte = Omit<FilaReporte, "corroboradores" | "registro" | "oculto">;

export interface ResultadoCorroboracionGuardada {
  /** false si esa direccion ya habia corroborado ese reporte (no se duplica). */
  insertada: boolean;
  reporte: FilaReporte;
}

export interface DatosDeAutor {
  reportes: FilaReporte[];
  corroboraciones: Array<{ reporteId: string; creadoEn: number }>;
  denuncias: Array<{
    reporteId: string;
    motivo: MotivoDenuncia;
    detalle: string | null;
    creadoEn: number;
  }>;
  consentimiento: Consentimiento | null;
}

export type ResultadoDenuncia =
  | { estado: "ok"; oculto: boolean }
  | { estado: "repetida" }
  | { estado: "no_existe" };

export interface ResultadoCuota {
  permitido: boolean;
  /** Epoch ms en que se libera la cuota, si se agoto. */
  reintentarEn: number | null;
}

/** Sobre cifrado del circulo de cuidado (ADR-046). El servidor no puede leerlo. */
export interface SobreGuardado {
  iv: string;
  datos: string;
  publicadoEn: number;
  expiraEn: number;
}

/**
 * Estado de un buzon del circulo (ADR-107). `revocado` sobrevive a la caducidad del
 * sobre: quien observa ve "dejo de compartir" y no "sin senal" (cierra R-04).
 */
export interface EstadoBuzon {
  sobre: SobreGuardado | null;
  revocado: boolean;
}

/**
 * Resultado de escribir en un buzon (ADR-107):
 *  - "sin_invitacion" / "invitacion_vencida": nadie registro la invitacion o paso su plazo
 *    antes de la primera escritura (cierra R-05).
 *  - "token_invalido": el buzon ya fue reclamado con otro token de escritura (cierra R-03).
 *  - "revocado": quien compartia lo corto; ese vinculo no se reabre.
 */
export type ResultadoEscrituraBuzon =
  | "ok"
  | "sin_invitacion"
  | "invitacion_vencida"
  | "token_invalido"
  | "revocado";

/** Ese id ya esta guardado (ADR-157). Lo lanza `insertarReporte`, que no guarda nada, con el reporte que lo tiene. */
export class ReporteRepetido extends Error {
  constructor(readonly publicado: FilaReporte) {
    super("ese reporte ya existe");
  }
}

/** Lo que la politica mira de un reporte ya guardado. */
export interface ReportePrevio extends ReporteEvaluable {
  id: string;
  oculto: boolean;
}

/**
 * La politica anti-Sybil, aplicada con el turno de escritura ya tomado (ADR-166): entre lo que mira y lo que se guarda
 * no entra nada mas.
 */
export interface PoliticaAlGuardar {
  /** Epoch ms: recibe los reportes creados desde aqui, del mas viejo al mas nuevo. */
  desde: number;
  /** Los de otros autores que esten mas lejos que esto pueden no venir (los propios vienen todos). Sin esto, vienen todos. */
  radioM?: number;
  /** Devuelve los ids que se confirman mutuamente con el nuevo. Si lanza, no se guarda nada y el error sale tal cual. */
  decidir(previos: readonly ReportePrevio[]): readonly string[];
}

/** Un reporte de la lista: los hashes de su comprobante no salen de la base (ADR-170). */
export type FilaDeLista<R extends ReciboBreve = ReciboBreve> = Omit<FilaReporte, "registro"> & { registro: R };

export interface ReporteInsertado extends FilaReporte {
  /** Ids de los reportes anteriores que este acaba de confirmar. */
  corroboro: string[];
}

export interface Repositorio {
  /* Reportes */
  /** Los `limite` mas nuevos de cada categoria (ADR-170), todos juntos y del mas nuevo al mas viejo. */
  listarReportes(opciones: {
    desde: number;
    limite: number;
    /** Solo los de estos grupos (`grupoDe` en lista.ts); sin esto, todos. */
    grupos?: readonly string[];
  }): Promise<FilaDeLista[]>;
  /** Un texto corto que cambia siempre que cambia lo que devolveria `listarReportes` con lo mismo (ADR-164). */
  versionDeReportes(opciones: { desde: number; limite: number }): Promise<string>;
  /** Por cada grupo con reportes en la lista, un texto corto que cambia si cambia alguno de ellos. */
  huellasDeReportes(opciones: { desde: number; limite: number }): Promise<Map<string, string>>;
  obtenerReporte(id: string): Promise<FilaReporte | null>;
  /**
   * Guarda el reporte y, en la misma escritura, las confirmaciones mutuas con los que `politica` elija (ADR-163): el
   * autor nuevo confirma cada uno y sus autores confirman el nuevo. Un reporte borrado u oculto se salta.
   * Lanza `ReporteRepetido` si el id ya esta guardado, antes de consultar la politica.
   */
  insertarReporte(nuevo: NuevoReporte, ahora: number, politica?: PoliticaAlGuardar): Promise<ReporteInsertado>;
  agregarCorroboracion(
    reporteId: string,
    corroborador: string,
    ahora: number,
  ): Promise<ResultadoCorroboracionGuardada | null>;
  /** Borra si `autorDireccion` es el autor. false si no existe o no es suyo. */
  borrarReporte(id: string, autorDireccion: string, ahora: number): Promise<boolean>;

  /*
   * Denuncias (ADR-108). Una por denunciante y reporte. Al llegar a `umbralOcultar`
   * denunciantes distintos, el reporte queda `oculto = true` en la misma transaccion.
   * La cola de moderacion es la tabla de denuncias; la revision es manual por ahora.
   */
  registrarDenuncia(
    reporteId: string,
    denunciante: string,
    motivo: MotivoDenuncia,
    detalle: string | null,
    umbralOcultar: number,
    ahora: number,
  ): Promise<ResultadoDenuncia>;

  /* Consentimiento (ADR-108): version aceptada y fecha, prueba del art. 9 */
  obtenerConsentimiento(autorDireccion: string): Promise<Consentimiento | null>;
  guardarConsentimiento(autorDireccion: string, consentimiento: Consentimiento): Promise<void>;

  /* Derechos ARCO: exportar y borrar incluyen denuncias hechas y consentimiento */
  exportarDatosDeAutor(autorDireccion: string): Promise<DatosDeAutor>;
  borrarDatosDeAutor(
    autorDireccion: string,
    ahora: number,
  ): Promise<{ reportes: number; corroboraciones: number }>;

  /* Registro encadenado */
  listarRegistro(opciones: { desde: number; limite: number }): Promise<EntradaRegistro[]>;
  /** Ultima secuencia del registro; 0 si esta vacio. */
  cabezaRegistro(): Promise<number>;

  /* Limite de frecuencia global (todas las instancias de Cloud Run comparten la base) */
  consumirCuota(clave: string, ventanaMs: number, maximo: number, ahora: number): Promise<ResultadoCuota>;

  /*
   * Buzon del circulo: reemplaza a Upstash Redis (ADR-107).
   * `tokenEscrituraHash` es SHA-256 (hex) del token que manda quien comparte; el
   * repositorio nunca recibe el token en claro. La primera escritura valida "reclama"
   * el buzon con ese hash; las siguientes y la revocacion exigen el mismo.
   * Las filas (invitacion, reclamo, revocacion) se conservan 30 dias desde la ultima
   * actividad y luego se borran; el sobre en si caduca en `expiraEn`.
   */
  /** Registra la invitacion de quien observa. false si ese vinculo ya existia. */
  registrarInvitacion(vinculoId: string, expiraEn: number, ahora: number): Promise<boolean>;
  leerSobre(vinculoId: string, ahora: number): Promise<EstadoBuzon>;
  guardarSobre(
    vinculoId: string,
    sobre: SobreGuardado,
    tokenEscrituraHash: string,
    ahora: number,
  ): Promise<ResultadoEscrituraBuzon>;
  /** Borra el sobre y marca el buzon como revocado. */
  revocarBuzon(
    vinculoId: string,
    tokenEscrituraHash: string,
    ahora: number,
  ): Promise<"ok" | "token_invalido" | "no_existe">;

  /* Operacion */
  salud(): Promise<boolean>;
  cerrar(): Promise<void>;
}
