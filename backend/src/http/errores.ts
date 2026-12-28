import type { CodigoErrorApi, ErrorApi, MotivoVinculoInutil } from "../../../src/lib/api/contrato";

/** Status HTTP de cada codigo del contrato. */
export const STATUS_POR_CODIGO: Record<CodigoErrorApi, number> = {
  no_autenticado: 401,
  prohibido: 403,
  no_encontrado: 404,
  entrada_invalida: 400,
  limite_tasa: 429,
  error_interno: 500,
  servicio_ocupado: 503,
  limite_horario: 429,
  zona_en_espera: 429,
  es_tuyo: 403,
  ya_corroboraste: 409,
  sin_ubicacion: 422,
  demasiado_lejos: 422,
  sin_consentimiento: 403,
  denuncia_repetida: 409,
};

/** Codigos de Postgres que significan "no hay sitio o tardo demasiado", no "algo esta mal". */
const CODIGOS_SATURACION = new Set([
  "53300", // too_many_connections
  "57014", // query_canceled: vencio statement_timeout, tambien esperando un candado
]);

/**
 * La base no alcanzo a atender (ADR-153). El pool avisa que no hubo conexion a tiempo con un error sin codigo:
 * solo se reconoce por su texto, y una prueba con el pool real falla si pg lo cambia.
 */
export function esBaseSaturada(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  const codigo = (error as { code?: unknown }).code;
  if (typeof codigo === "string") return CODIGOS_SATURACION.has(codigo);
  return (
    error.message === "timeout exceeded when trying to connect" ||
    error.message === "Connection terminated due to connection timeout"
  );
}

export interface OpcionesError {
  /** Sobrescribe el status por defecto del codigo (413, 415...). */
  status?: number;
  proximoPermitidoEn?: number | null;
  /** Solo en el buzon del circulo (ADR-162): se agrega a la respuesta. */
  motivo?: MotivoVinculoInutil;
}

/** Se lanza desde cualquier capa; `app.onError` la convierte en un `ErrorApi`. */
export class ErrorHttp extends Error {
  readonly status: number;
  readonly codigo: CodigoErrorApi;
  readonly proximoPermitidoEn: number | null;
  readonly motivo: MotivoVinculoInutil | undefined;

  constructor(codigo: CodigoErrorApi, mensaje: string, opciones: OpcionesError = {}) {
    super(mensaje);
    this.codigo = codigo;
    this.status = opciones.status ?? STATUS_POR_CODIGO[codigo];
    this.proximoPermitidoEn = opciones.proximoPermitidoEn ?? null;
    this.motivo = opciones.motivo;
  }

  /**
   * Cuerpo del error. Las rutas mudadas tal cual desde Next.js (`legacy`: sismos y escalamiento) agregan ademas el campo
   * `error` que el cliente actual ya lee: el cuerpo es un superconjunto del anterior.
   */
  cuerpo(legacy: boolean): ErrorApi & { error?: string } {
    const base: ErrorApi = {
      ok: false,
      codigo: this.codigo,
      mensaje: this.message,
      proximoPermitidoEn: this.proximoPermitidoEn,
      ...(this.motivo ? { motivo: this.motivo } : {}),
    };
    return legacy ? { ...base, error: this.message } : base;
  }
}
