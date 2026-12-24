import type * as MapLibreGL from "maplibre-gl";

export type BibliotecaMapa = typeof MapLibreGL;

let promesaBiblioteca: Promise<BibliotecaMapa> | null = null;

/**
 * Carga MapLibre una sola vez y solo cuando se entra al mapa (nunca en la portada, ADR-119).
 * La pantalla del mapa la llama en cuanto sabe que hay WebGL2, para que la descarga corra
 * mientras llega el resto del código del mapa.
 */
export function cargarMapLibre(): Promise<BibliotecaMapa> {
  promesaBiblioteca ??= import("maplibre-gl")
    .then((lib) => {
      if (!lib.getWorkerUrl()) {
        // El worker se sirve desde el propio origen (worker-src 'self' en la CSP), no desde un CDN.
        lib.setWorkerUrl(
          new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).toString(),
        );
      }
      return lib;
    })
    .catch((error: unknown) => {
      promesaBiblioteca = null;
      throw error;
    });
  return promesaBiblioteca;
}
