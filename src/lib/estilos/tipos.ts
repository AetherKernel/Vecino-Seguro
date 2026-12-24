/**
 * Formato de un estilo (ADR-118). Un estilo es SOLO DATOS: nunca CSS, HTML, scripts ni
 * enlaces. Todo lo que no está en esta lista cerrada lo fija el sistema, no el autor del
 * estilo: botones de emergencia, colores y formas de las categorías, textos legales, logo,
 * tamaños y posición de los elementos.
 */

export const VERSION_FORMATO = 1;

/** Los 13 colores que un estilo puede definir. El orden es el de la paleta. */
export const TOKENS_COLOR = [
  "fondo",
  "superficie",
  "superficieAlta",
  "borde",
  "texto",
  "suave",
  "tenue",
  "marca",
  "marcaOscura",
  "alerta",
  "ambar",
  "info",
  "sobreMarca",
] as const;
export type TokenColor = (typeof TOKENS_COLOR)[number];

/** Mapas base de OpenFreeMap permitidos. Lista cerrada: un estilo no puede apuntar a otra URL. */
export const MAPAS_BASE = ["liberty", "bright", "positron", "dark", "fiord"] as const;
export type MapaBase = (typeof MAPAS_BASE)[number];

export const RADIOS = ["recto", "suave", "redondo"] as const;
export type RadioBordes = (typeof RADIOS)[number];

export const ESQUEMAS = ["claro", "oscuro"] as const;
export type Esquema = (typeof ESQUEMAS)[number];

/** `alto` exige 7:1 en todos los pares; `normal`, 4.5:1. */
export const NIVELES_CONTRASTE = ["normal", "alto"] as const;
export type NivelContraste = (typeof NIVELES_CONTRASTE)[number];

export const LICENCIAS = ["CC0-1.0", "CC-BY-4.0", "CC-BY-SA-4.0"] as const;
export type Licencia = (typeof LICENCIAS)[number];

export interface EstiloApp {
  formato: typeof VERSION_FORMATO;
  /** Minúsculas, números y guiones: 3 a 32 caracteres. */
  id: string;
  nombre: string;
  autor: string;
  /** Versión del estilo, `1.0.0`. */
  version: string;
  licencia: Licencia;
  esquema: Esquema;
  contraste: NivelContraste;
  colores: Record<TokenColor, string>;
  mapaBase: MapaBase;
  radio: RadioBordes;
}

/** Id del estilo que se usa si no hay uno guardado o si el guardado no pasa la validación. */
export const ID_ESTILO_POR_DEFECTO = "asfalto";
