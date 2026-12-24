import { esHexEstricto, mezclar, razonContraste } from "./contraste";
import {
  ESQUEMAS,
  LICENCIAS,
  MAPAS_BASE,
  NIVELES_CONTRASTE,
  RADIOS,
  TOKENS_COLOR,
  VERSION_FORMATO,
  type EstiloApp,
  type TokenColor,
} from "./tipos";

/**
 * Validador de estilos (ADR-118). Puro: recibe cualquier valor y devuelve el estilo ya
 * tipado o la lista de problemas en palabras simples. Un estilo que no pasa NO se carga y la
 * app usa el de fábrica.
 *
 * Rechaza claves desconocidas, así que un estilo no puede traer CSS, HTML, scripts ni
 * enlaces: todo valor es un hex estricto, un elemento de una lista cerrada o un texto corto
 * con un alfabeto limitado.
 */

// --- Contraste ------------------------------------------------------------------------

export const MINIMO_CONTRASTE = { normal: 4.5, alto: 7 } as const;

/** Opacidad con la que la app pinta un color sobre sí mismo en fondos teñidos (`/20`). */
export const ALFA_TINTE = 0.2;

export type ParContraste =
  | { tipo: "directo"; texto: TokenColor; fondo: TokenColor }
  | { tipo: "tinte"; texto: TokenColor; sobre: TokenColor };

const TEXTOS_BASE: readonly TokenColor[] = ["texto", "suave", "tenue"];
const ACENTOS: readonly TokenColor[] = ["marca", "alerta", "ambar", "info"];
const FONDOS_BASE: readonly TokenColor[] = ["fondo", "superficie", "superficieAlta"];

/**
 * Los 31 pares de color que usa la app y que un estilo tiene que cumplir:
 *  - 9: texto, suave y tenue sobre fondo, superficie y superficie-alta;
 *  - 12: marca, alerta, ámbar y info (como texto) sobre esos tres fondos;
 *  - 1: sobre-marca sobre marca (el texto de los botones de acción);
 *  - 1: marca sobre marca-oscura (el elemento activo de la barra);
 *  - 8: cada acento como texto sobre su propio fondo teñido a /20, encima de fondo y de
 *    superficie (las etiquetas `bg-marca/20 text-marca`).
 */
export const PARES_CONTRASTE: readonly ParContraste[] = [
  ...TEXTOS_BASE.flatMap((texto) =>
    FONDOS_BASE.map((fondo): ParContraste => ({ tipo: "directo", texto, fondo })),
  ),
  ...ACENTOS.flatMap((texto) =>
    FONDOS_BASE.map((fondo): ParContraste => ({ tipo: "directo", texto, fondo })),
  ),
  { tipo: "directo", texto: "sobreMarca", fondo: "marca" },
  { tipo: "directo", texto: "marca", fondo: "marcaOscura" },
  ...ACENTOS.flatMap((texto) =>
    (["fondo", "superficie"] as const).map((sobre): ParContraste => ({
      tipo: "tinte",
      texto,
      sobre,
    })),
  ),
];

const NOMBRE_TOKEN: Record<TokenColor, string> = {
  fondo: "el fondo de la pantalla",
  superficie: "el fondo de las tarjetas",
  superficieAlta: "el fondo de las tarjetas elevadas",
  borde: "el borde",
  texto: "el texto principal",
  suave: "el texto de apoyo",
  tenue: "el texto secundario",
  marca: "el color de marca",
  marcaOscura: "el fondo de la marca",
  alerta: "el color de alerta",
  ambar: "el color de aviso",
  info: "el color de información",
  sobreMarca: "el texto sobre la marca",
};

export function nombreDeToken(token: TokenColor): string {
  return NOMBRE_TOKEN[token];
}

export interface ResultadoPar {
  par: ParContraste;
  razon: number;
  minimo: number;
  cumple: boolean;
}

/** Colores de un par ya resueltos a hex: el texto y el fondo sobre el que se lee. */
export function coloresDelPar(
  par: ParContraste,
  colores: Record<TokenColor, string>,
): { texto: string; fondo: string } {
  const texto = colores[par.texto];
  if (par.tipo === "directo") return { texto, fondo: colores[par.fondo] };
  return { texto, fondo: mezclar(texto, colores[par.sobre], ALFA_TINTE) };
}

export function evaluarContraste(
  colores: Record<TokenColor, string>,
  nivel: "normal" | "alto",
): ResultadoPar[] {
  const minimo = MINIMO_CONTRASTE[nivel];
  return PARES_CONTRASTE.map((par) => {
    const { texto, fondo } = coloresDelPar(par, colores);
    const razon = razonContraste(texto, fondo);
    return { par, razon, minimo, cumple: razon >= minimo };
  });
}

export function describirPar(par: ParContraste): string {
  if (par.tipo === "directo") {
    return `${nombreDeToken(par.texto)} sobre ${nombreDeToken(par.fondo)}`;
  }
  return `${nombreDeToken(par.texto)} sobre su propio fondo suave (encima de ${nombreDeToken(par.sobre)})`;
}

// --- Textos ---------------------------------------------------------------------------

/** Palabras que un estilo no puede llevar en su nombre ni en su autor: nadie finge ser una autoridad. */
export const PALABRAS_RESERVADAS = [
  "policia",
  "serenazgo",
  "municipalidad",
  "pnp",
  "oficial",
  "samu",
  "bomberos",
  "gobierno",
] as const;

function sinTildes(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
}

const ALFABETO_TEXTO = /^[\p{L}\p{N}][\p{L}\p{N} '’-]*$/u;

/** Devuelve el motivo por el que un nombre o autor no vale, o `null` si vale. */
export function problemaDeTexto(texto: unknown, minimo: number, maximo: number): string | null {
  if (typeof texto !== "string") return "tiene que ser un texto";
  if (texto !== texto.trim() || /\s{2,}/.test(texto)) return "no puede tener espacios de más";
  if (texto.length < minimo || texto.length > maximo) {
    return `tiene que tener entre ${minimo} y ${maximo} letras`;
  }
  if (!ALFABETO_TEXTO.test(texto)) {
    return "solo admite letras, números, espacios y guiones; sin enlaces ni símbolos";
  }
  const plano = sinTildes(texto);
  if (/\d{3,}/.test(plano)) return "no puede tener números de teléfono ni de emergencia";
  if (/www|http|\.com|arroba/.test(plano)) return "no puede tener enlaces";
  const reservada = PALABRAS_RESERVADAS.find((p) => plano.includes(p));
  if (reservada)
    return `no puede usar la palabra «${reservada}»: podría confundirse con una autoridad`;
  return null;
}

// --- Validación completa --------------------------------------------------------------

export interface ErrorEstilo {
  campo: string;
  mensaje: string;
}

export type ResultadoValidacion =
  { ok: true; estilo: EstiloApp } | { ok: false; errores: ErrorEstilo[] };

const CLAVES_ESTILO = [
  "formato",
  "id",
  "nombre",
  "autor",
  "version",
  "licencia",
  "esquema",
  "contraste",
  "colores",
  "mapaBase",
  "radio",
] as const;

function esObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === "object" && valor !== null && !Array.isArray(valor);
}

function incluye<T extends string>(lista: readonly T[], valor: unknown): valor is T {
  return typeof valor === "string" && (lista as readonly string[]).includes(valor);
}

export function validarEstilo(entrada: unknown): ResultadoValidacion {
  const errores: ErrorEstilo[] = [];
  const falla = (campo: string, mensaje: string) => errores.push({ campo, mensaje });

  if (!esObjeto(entrada))
    return { ok: false, errores: [{ campo: "estilo", mensaje: "no es un estilo" }] };

  for (const clave of Object.keys(entrada)) {
    if (!(CLAVES_ESTILO as readonly string[]).includes(clave)) {
      falla(clave, "este campo no existe en un estilo");
    }
  }

  if (entrada.formato !== VERSION_FORMATO)
    falla("formato", `tiene que ser la versión ${VERSION_FORMATO}`);
  if (typeof entrada.id !== "string" || !/^[a-z0-9-]{3,32}$/.test(entrada.id)) {
    falla("id", "tiene que tener de 3 a 32 letras minúsculas, números o guiones");
  }
  const pNombre = problemaDeTexto(entrada.nombre, 2, 24);
  if (pNombre) falla("nombre", pNombre);
  const pAutor = problemaDeTexto(entrada.autor, 2, 40);
  if (pAutor) falla("autor", pAutor);
  if (typeof entrada.version !== "string" || !/^\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(entrada.version)) {
    falla("version", "tiene que verse así: 1.0.0");
  }
  if (!incluye(LICENCIAS, entrada.licencia)) falla("licencia", "no es una licencia permitida");
  if (!incluye(ESQUEMAS, entrada.esquema)) falla("esquema", "tiene que ser claro u oscuro");
  if (!incluye(NIVELES_CONTRASTE, entrada.contraste))
    falla("contraste", "tiene que ser normal o alto");
  if (!incluye(MAPAS_BASE, entrada.mapaBase))
    falla("mapaBase", "no es uno de los mapas disponibles");
  if (!incluye(RADIOS, entrada.radio)) falla("radio", "no es una forma de bordes disponible");

  const colores: Partial<Record<TokenColor, string>> = {};
  if (!esObjeto(entrada.colores)) {
    falla("colores", "faltan los colores");
  } else {
    for (const clave of Object.keys(entrada.colores)) {
      if (!(TOKENS_COLOR as readonly string[]).includes(clave))
        falla(`colores.${clave}`, "este color no existe");
    }
    for (const token of TOKENS_COLOR) {
      const valor = entrada.colores[token];
      if (!esHexEstricto(valor)) falla(`colores.${token}`, "tiene que ser un color como #1a2b3c");
      else colores[token] = valor;
    }
  }

  if (errores.length > 0) return { ok: false, errores };

  const completo = colores as Record<TokenColor, string>;
  const nivel = entrada.contraste as "normal" | "alto";
  for (const r of evaluarContraste(completo, nivel)) {
    if (!r.cumple) {
      falla(
        `colores.${r.par.texto}`,
        `${capitalizar(describirPar(r.par))} no se lee bien: da ${r.razon.toFixed(1)} y hace falta ${r.minimo}`,
      );
    }
  }
  if (errores.length > 0) return { ok: false, errores };

  return {
    ok: true,
    estilo: {
      formato: VERSION_FORMATO,
      id: entrada.id as string,
      nombre: entrada.nombre as string,
      autor: entrada.autor as string,
      version: entrada.version as string,
      licencia: entrada.licencia as EstiloApp["licencia"],
      esquema: entrada.esquema as EstiloApp["esquema"],
      contraste: nivel,
      colores: completo,
      mapaBase: entrada.mapaBase as EstiloApp["mapaBase"],
      radio: entrada.radio as EstiloApp["radio"],
    },
  };
}

function capitalizar(texto: string): string {
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}
