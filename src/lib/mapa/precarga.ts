import { ORIGEN_MAPA } from "./estilo";
import { quitarFuentesRaster } from "./recolorear";

/**
 * Precarga del estilo del mapa base (ADR-119).
 *
 * MapLibre pide el estilo, luego el TileJSON de cada fuente y recién después las teselas: tres
 * viajes seguidos que, en una red lenta, se suman al tiempo de descargar la propia biblioteca.
 * Aquí se piden el estilo y el TileJSON mientras la biblioteca baja, y se le entrega a MapLibre
 * el estilo ya resuelto (sin `url` en las fuentes). Si algo falla, se le pasa la dirección y
 * MapLibre lo pide por su cuenta: la precarga solo adelanta trabajo, nunca lo reemplaza.
 *
 * Solo se sigue una dirección que empiece por el origen del mapa (ORIGEN_MAPA): un estilo
 * no puede mandar a la app a pedir cosas a otro servidor.
 */

type Json = Record<string, unknown>;
export type EstiloResuelto = string | Json;

const PROPIEDADES_TILEJSON = ["tiles", "minzoom", "maxzoom", "attribution", "bounds", "scheme"];
const MAXIMO_MS = 12_000;

const cache = new Map<string, Promise<EstiloResuelto>>();

async function pedirJson(url: string): Promise<Json> {
  const respuesta = await fetch(url, { signal: AbortSignal.timeout(MAXIMO_MS) });
  if (!respuesta.ok) throw new Error(`HTTP ${respuesta.status}`);
  return (await respuesta.json()) as Json;
}

function esDelOrigen(url: unknown, origen: string): url is string {
  return typeof url === "string" && url.startsWith(`${origen}/`);
}

async function resolver(url: string, origen: string): Promise<EstiloResuelto> {
  try {
    // Las imágenes de fondo del mundo (raster) no se usan: ni se pide su TileJSON.
    const estilo = quitarFuentesRaster(await pedirJson(url));
    const fuentes = estilo.sources as Record<string, Json> | undefined;
    if (!fuentes) return url;
    await Promise.all(
      Object.entries(fuentes).map(async ([nombre, fuente]) => {
        if (!esDelOrigen(fuente.url, origen)) return;
        const tilejson = await pedirJson(fuente.url);
        if (!Array.isArray(tilejson.tiles)) return;
        if (!(tilejson.tiles as unknown[]).every((t) => esDelOrigen(t, origen))) return;
        const resuelta: Json = { ...fuente };
        delete resuelta.url;
        for (const clave of PROPIEDADES_TILEJSON) {
          if (tilejson[clave] !== undefined) resuelta[clave] = tilejson[clave];
        }
        fuentes[nombre] = resuelta;
      }),
    );
    return estilo;
  } catch {
    return url;
  }
}

/**
 * Estilo ya resuelto si se pudo; si no, la misma dirección. Nunca rechaza. Se guarda por
 * dirección, pero solo lo que salió bien: un fallo no se queda en la caché, porque «Reintentar»
 * tiene que volver a precargar (si no, MapLibre pide el TileJSON por su cuenta y la atribución
 * vuelve en inglés, V2-023).
 */
export function estiloPrecargado(
  url: string,
  origen: string = ORIGEN_MAPA,
): Promise<EstiloResuelto> {
  let promesa = cache.get(url);
  if (!promesa) {
    promesa = resolver(url, origen).then((resuelto) => {
      if (typeof resuelto === "string") cache.delete(url);
      return resuelto;
    });
    cache.set(url, promesa);
  }
  return promesa;
}

/** Empieza a pedir el estilo sin esperar el resultado (al entrar a la pantalla del mapa). */
export function precalentarEstilo(url: string): void {
  void estiloPrecargado(url);
}
