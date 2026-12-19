import type { CodigoErrorApi, ErrorApi } from "../../../src/lib/api/contrato";

/** Status HTTP de cada codigo del contrato. */
export const STATUS_POR_CODIGO: Record<CodigoErrorApi, number> = {
  no_autenticado: 401,
  prohibido: 403,
  no_encontrado: 404,
  entrada_invalida: 400,
  limite_tasa: 429,
  error_interno: 500,
  limite_horario: 429,
  zona_en_espera: 429,
  es_tuyo: 403,
  ya_corroboraste: 409,
  sin_ubicacion: 422,
  demasiado_lejos: 422,
  sin_consentimiento: 403,
  denuncia_repetida: 409,
};

export interface OpcionesError {
  /** Sobrescribe el status por defecto del codigo (413, 415...). */
  status?: number;
  proximoPermitidoEn?: number | null;
}

/** Se lanza desde cualquier capa; `app.onError` la convierte en un `ErrorApi`. */
export class ErrorHttp extends Error {
  readonly status: number;
  readonly codigo: CodigoErrorApi;
  readonly proximoPermitidoEn: number | null;

  constructor(codigo: CodigoErrorApi, mensaje: string, opciones: OpcionesError = {}) {
    super(mensaje);
    this.codigo = codigo;
    this.status = opciones.status ?? STATUS_POR_CODIGO[codigo];
    this.proximoPermitidoEn = opciones.proximoPermitidoEn ?? null;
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
    };
    return legacy ? { ...base, error: this.message } : base;
  }
}
