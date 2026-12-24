import { CONFIG } from "../config";
import { construirReportesSembrados } from "../seed";
import { crearAdaptadorApi } from "./api";
import type { AdaptadorRegistro } from "./adaptador";
import { CLAVE_V2, crearAlmacenNavegador } from "./local";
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
 * Cada ventana guarda en memoria lo que leyo. Si en otra se borra todo, esta tiene que soltarlo: si
 * no, su proxima escritura devuelve al telefono lo recien borrado. Solo al borrarse la clave y no en
 * cada escritura, para no perder lo que aqui no se pudo guardar por falta de espacio.
 */
function soltarSiOtraVentanaBorra(registro: AdaptadorRegistro): void {
  if (typeof window === "undefined") return;
  window.addEventListener("storage", (e) => {
    // `key` es null cuando se vacia el almacen entero.
    if (e.key === null || (e.key === CLAVE_V2 && e.newValue === null)) registro.olvidarMemoria?.();
  });
}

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
  soltarSiOtraVentanaBorra(cache);
  return cache;
}
