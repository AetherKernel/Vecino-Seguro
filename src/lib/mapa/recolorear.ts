import type { PaletaMapa } from "./paleta";

/**
 * Pinta el estilo del mapa base con la paleta de la app (ADR-119). Trabaja sobre el estilo ya
 * descargado: no hace ninguna petición y devuelve un estilo nuevo sin tocar el original.
 *
 * Es deliberadamente tolerante: reconoce las capas por su tipo, su `source-layer` (los nombres
 * del esquema OpenMapTiles, que no cambian) y, para distinguir calles, por palabras en el id.
 * Una capa que no reconoce se deja como viene; si OpenFreeMap renombra o añade capas, el mapa
 * sigue funcionando y, a lo sumo, una capa nueva conserva su color original. Los nombres
 * (símbolos de texto) se pintan siempre, sea cual sea su capa.
 */

export type Json = Record<string, unknown>;

const PARQUES = /park|wood|forest|grass|garden|golf|pitch|cemetery|recreation|nature|scrub|farm/i;
const AGUA = /water|ocean|sea|lake|river/i;
const SENDEROS = /path|foot|pedestrian|track|steps|cycleway|bridleway/i;
const FERROCARRIL = /rail|transit|subway|tram/i;
const CALLES_MAYORES = /motorway|trunk|primary|major/i;
const CALLES_MEDIAS = /secondary|tertiary/i;
const CALLES_BORDE = /casing/i;
/** Calles chicas y senderos: solo se dibujan al acercarse, para que los nombres y los avisos se lean. */
const CALLES_CHICAS =
  /minor|service|track|path|foot|pedestrian|cycle|steps|living|residential|unclassified/i;
const ZOOM_CALLES_CHICAS = 14;
/** Capas que solo agregan ruido sobre el suelo del mapa o que dependen de imágenes del estilo. */
const OCULTAS = ["poi", "aerodrome_label", "housenumber", "mountain_peak"];

const esObjeto = (v: unknown): v is Json =>
  typeof v === "object" && v !== null && !Array.isArray(v);

function colorDeRelleno(sl: string, id: string, p: PaletaMapa): string | null {
  switch (sl) {
    case "water":
      return p.agua;
    case "park":
      return p.parque;
    case "building":
      return p.edificio;
    case "aeroway":
      return p.edificio;
    case "transportation":
      return p.calleMenor;
    case "landcover":
    case "landuse":
      if (AGUA.test(id)) return p.agua;
      return PARQUES.test(id) ? p.parque : p.fondo;
    default:
      return null;
  }
}

function colorDeLinea(sl: string, id: string, p: PaletaMapa): string | null {
  switch (sl) {
    case "waterway":
      return p.agua;
    case "park":
      return p.parque;
    case "boundary":
      return p.limite;
    case "aeroway":
      return p.calleMenor;
    case "transportation":
      if (CALLES_BORDE.test(id)) return p.calleBorde;
      if (FERROCARRIL.test(id)) return p.ferrocarril;
      if (SENDEROS.test(id)) return p.sendero;
      if (CALLES_MAYORES.test(id)) return p.calleMayor;
      if (CALLES_MEDIAS.test(id)) return p.calleMedia;
      return p.calleMenor;
    default:
      return null;
  }
}

/** Una capa recoloreada. Nunca modifica la que recibe. */
export function recolorearCapa(capa: Json, p: PaletaMapa): Json {
  const tipo = String(capa.type ?? "");
  const sl = typeof capa["source-layer"] === "string" ? capa["source-layer"] : "";
  const id = String(capa.id ?? "");
  const paint: Json = esObjeto(capa.paint) ? { ...capa.paint } : {};
  const layout: Json = esObjeto(capa.layout) ? { ...capa.layout } : {};
  const resultado: Json = { ...capa, paint, layout };

  if (tipo === "background") {
    paint["background-color"] = p.fondo;
    delete paint["background-pattern"];
    delete paint["background-opacity"];
  } else if (tipo === "raster" || tipo === "fill-extrusion" || tipo === "hillshade") {
    layout.visibility = "none";
  } else if (tipo === "fill") {
    const color = colorDeRelleno(sl, id, p);
    if (color) {
      paint["fill-color"] = color;
      paint["fill-opacity"] = 1;
      delete paint["fill-pattern"];
      if ("fill-outline-color" in paint) paint["fill-outline-color"] = color;
      delete paint["fill-antialias"];
    }
  } else if (tipo === "line") {
    const color = colorDeLinea(sl, id, p);
    if (color) {
      paint["line-color"] = color;
      paint["line-opacity"] = 1;
      delete paint["line-gradient"];
      delete paint["line-pattern"];
      if (sl === "transportation" && CALLES_CHICAS.test(id) && !CALLES_MAYORES.test(id)) {
        const previo = typeof capa.minzoom === "number" ? capa.minzoom : 0;
        resultado.minzoom = Math.max(previo, ZOOM_CALLES_CHICAS);
      }
    }
  } else if (tipo === "symbol") {
    if (OCULTAS.includes(sl) || sl === "transportation") {
      // Iconos (comercios, flechas de sentido único) y rótulos menores: dependen del `sprite`
      // del estilo, que no se descarga, y no ayudan a leer dónde están los avisos.
      layout.visibility = "none";
    } else if ("text-field" in layout || "text-font" in layout) {
      paint["text-color"] = p.texto;
      paint["text-halo-color"] = p.halo;
      paint["text-halo-width"] = 2;
      paint["text-halo-blur"] = 0.4;
      delete paint["text-opacity"];
      delete layout["icon-image"];
    } else {
      layout.visibility = "none";
    }
  }
  return resultado;
}

/** Quita lo que el mapa de la app no usa: imágenes de fondo del mundo y el `sprite`. */
function sinRaster(estilo: Json): Json {
  const fuentes = esObjeto(estilo.sources) ? { ...estilo.sources } : {};
  const quitadas = new Set<string>();
  for (const [nombre, fuente] of Object.entries(fuentes)) {
    if (esObjeto(fuente) && fuente.type === "raster") {
      quitadas.add(nombre);
      delete fuentes[nombre];
    }
  }
  const capas = Array.isArray(estilo.layers)
    ? estilo.layers.filter((c) => !(esObjeto(c) && quitadas.has(String(c.source ?? ""))))
    : estilo.layers;
  return { ...estilo, sources: fuentes, layers: capas };
}

/** Quita las fuentes de imagen (raster) y las capas que las usan. Sirve antes de pedir sus TileJSON. */
export function quitarFuentesRaster(estilo: Json): Json {
  try {
    return sinRaster(estilo);
  } catch {
    return estilo;
  }
}

/**
 * El estilo completo recoloreado. Si algo falla en una capa, esa capa queda como venía; si el
 * estilo no tiene el formato esperado, se devuelve tal cual.
 */
export function recolorearEstiloMapa(estilo: Json, p: PaletaMapa): Json {
  if (!Array.isArray(estilo.layers)) return estilo;
  const base = quitarFuentesRaster(estilo);
  const capas = (base.layers as unknown[]).map((capa) => {
    if (!esObjeto(capa)) return capa;
    try {
      return recolorearCapa(capa, p);
    } catch {
      return capa;
    }
  });
  const resultado: Json = { ...base, layers: capas };
  // Ya no queda ninguna capa que use iconos del `sprite`: se evita descargarlo.
  delete resultado.sprite;
  return resultado;
}
