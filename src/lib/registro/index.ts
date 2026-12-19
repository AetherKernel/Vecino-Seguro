import { CONFIG } from "../config";
import { construirReportesSembrados } from "../seed";
import { crearAdaptadorApi } from "./api";
import type { AdaptadorRegistro } from "./adaptador";
import { crearAlmacenNavegador } from "./local";
import { crearAdaptadorSimulado } from "./simulado";

export type {
  AdaptadorRegistro,
  CodigoFalloRegistro,
  FalloRegistro,
  ModoRegistro,
  ResultadoRegistro,
  SolicitudRegistro,
} from "./adaptador";

let cache: AdaptadorRegistro | null = null;

/**
 * Unico punto de entrada al registro. Las pantallas llaman a esto y nunca importan una
 * implementacion concreta.
 *
 * `NEXT_PUBLIC_REGISTRO_MODO=api` usa el backend; cualquier otro valor (o ninguno) deja
 * la implementacion local, que no necesita servidor.
 */
export function obtenerAdaptadorDeRegistro(): AdaptadorRegistro {
  if (cache) return cache;

  cache =
    CONFIG.modoRegistro === "api"
      ? crearAdaptadorApi()
      : crearAdaptadorSimulado({
          almacen: crearAlmacenNavegador(),
          sembrar: construirReportesSembrados,
          permitirSemillas: CONFIG.datosDemo,
        });
  return cache;
}
