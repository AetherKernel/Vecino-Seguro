import { evaluarPaletaMapa, fallosDePaletaMapa } from "@/lib/mapa/paleta";
import { mezclar } from "./contraste";
import { CLAVE_ESTILOS_PROPIOS } from "./claves";
import {
  describirPar,
  evaluarContraste,
  nombreDeToken,
  problemaDeTexto,
  validarEstilo,
  type ErrorEstilo,
} from "./validar";
import { TOKENS_COLOR, VERSION_FORMATO, type EstiloApp, type TokenColor } from "./tipos";

/**
 * Estilos propios (ADR-121): los que una persona crea en Cuenta → Estilos. Viven SOLO en este
 * teléfono (localStorage) y pasan por el mismo validador que los cinco incluidos, más la paleta
 * del mapa: un estilo cuyo texto, calles o avisos no se leen en el mapa no se puede guardar.
 *
 * No hay compartir, subir ni vender: el formato ya lleva autor, versión y licencia para que, si
 * algún día se comparten, el estilo viaje como el mismo archivo de datos validado (ADR-121).
 */

export const MAXIMO_ESTILOS_PROPIOS = 5;
export const PREFIJO_ID_PROPIO = "propio-";
/** Quién figura como autor de un estilo propio. */
export const AUTOR_ESTILO_PROPIO = "Yo";

type Almacen = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function almacenLocal(): Almacen | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

/** Los estilos propios guardados. Lo que no pase el validador se descarta, nunca se carga. */
export function leerEstilosPropios(almacen: Almacen | null = almacenLocal()): EstiloApp[] {
  try {
    const crudo = almacen?.getItem(CLAVE_ESTILOS_PROPIOS);
    if (!crudo) return [];
    const lista: unknown = JSON.parse(crudo);
    if (!Array.isArray(lista)) return [];
    const validos: EstiloApp[] = [];
    for (const dato of lista.slice(0, MAXIMO_ESTILOS_PROPIOS)) {
      const r = validarEstilo(dato);
      if (!r.ok || !r.estilo.id.startsWith(PREFIJO_ID_PROPIO)) continue;
      if (fallosDePaletaMapa(r.estilo).length > 0) continue;
      validos.push(r.estilo);
    }
    return validos;
  } catch {
    return [];
  }
}

function escribir(lista: EstiloApp[], almacen: Almacen | null): boolean {
  try {
    if (!almacen) return false;
    almacen.setItem(CLAVE_ESTILOS_PROPIOS, JSON.stringify(lista));
    return true;
  } catch {
    return false;
  }
}

export interface RevisionEstilo {
  /** Se puede guardar: pasa el validador y la paleta del mapa. */
  valido: boolean;
  errores: ErrorEstilo[];
  /** Pares del mapa que no se leen, en palabras de todos los días. */
  problemasMapa: string[];
}

/** Todo lo que impide guardar un estilo, en palabras simples. */
export function revisarEstiloPropio(estilo: EstiloApp): RevisionEstilo {
  const r = validarEstilo(estilo);
  const errores: ErrorEstilo[] = r.ok ? [] : r.errores;
  if (!estilo.id.startsWith(PREFIJO_ID_PROPIO)) {
    errores.push({ campo: "id", mensaje: "un estilo propio lleva el prefijo «propio-»" });
  }
  // El mapa solo se revisa si los colores son colores: con un color roto no hay paleta.
  const coloresOk = TOKENS_COLOR.every((t) => /^#[0-9a-f]{6}$/.test(estilo.colores[t] ?? ""));
  const problemasMapa = coloresOk
    ? fallosDePaletaMapa(estilo).map(
        (f) =>
          `${f.descripcion} no se leen bien en el mapa: dan ${f.razon.toFixed(1)} y hace falta ${f.minimo}`,
      )
    : [];
  return { valido: errores.length === 0 && problemasMapa.length === 0, errores, problemasMapa };
}

export type ResultadoGuardado = { ok: true; estilos: EstiloApp[] } | { ok: false; motivo: string };

/** Guarda (o reemplaza, si el id ya existe) un estilo propio. Nunca guarda uno que no pase la revisión. */
export function guardarEstiloPropio(
  estilo: EstiloApp,
  almacen: Almacen | null = almacenLocal(),
): ResultadoGuardado {
  const revision = revisarEstiloPropio(estilo);
  if (!revision.valido) {
    const primero =
      revision.errores[0]?.mensaje ?? revision.problemasMapa[0] ?? "no es un estilo válido";
    return { ok: false, motivo: primero };
  }
  const actuales = leerEstilosPropios(almacen);
  const existe = actuales.some((e) => e.id === estilo.id);
  if (!existe && actuales.length >= MAXIMO_ESTILOS_PROPIOS) {
    return {
      ok: false,
      motivo: `Ya tienes ${MAXIMO_ESTILOS_PROPIOS} estilos propios. Borra uno para crear otro.`,
    };
  }
  const nuevos = existe
    ? actuales.map((e) => (e.id === estilo.id ? estilo : e))
    : [...actuales, estilo];
  if (!escribir(nuevos, almacen)) {
    return {
      ok: false,
      motivo: "No se pudo guardar en este teléfono (sin espacio o modo privado).",
    };
  }
  return { ok: true, estilos: nuevos };
}

export function borrarEstiloPropio(
  id: string,
  almacen: Almacen | null = almacenLocal(),
): EstiloApp[] {
  const restantes = leerEstilosPropios(almacen).filter((e) => e.id !== id);
  escribir(restantes, almacen);
  return restantes;
}

/** Un estilo nuevo a partir de otro, listo para editar. El id lo da quien lo guarda. */
export function estiloNuevoDesde(base: EstiloApp, id: string): EstiloApp {
  return {
    formato: VERSION_FORMATO,
    id,
    nombre: "Mi estilo",
    autor: AUTOR_ESTILO_PROPIO,
    version: "1.0.0",
    licencia: "CC-BY-4.0",
    esquema: base.esquema,
    contraste: base.contraste,
    colores: { ...base.colores },
    mapaBase: base.mapaBase,
    radio: base.radio,
  };
}

/** «Mi estilo», o «Mi estilo 2» si ya hay uno: con el mismo nombre no se sabía cuál borrar (V2-124). */
export function nombreLibre(usados: readonly string[]): string {
  let nombre = "Mi estilo";
  for (let n = 2; usados.includes(nombre); n++) nombre = `Mi estilo ${n}`;
  return nombre;
}

/** `propio-` y seis letras o números; el azar lo pone quien llama. */
export function idPropioNuevo(azar: () => number = Math.random): string {
  const letras = "abcdefghjkmnpqrstuvwxyz23456789";
  let sufijo = "";
  for (let i = 0; i < 6; i++) sufijo += letras[Math.floor(azar() * letras.length)];
  return `${PREFIJO_ID_PROPIO}${sufijo}`;
}

/** Problema con el nombre de un estilo, o `null`. */
export function problemaConElNombre(nombre: string): string | null {
  return problemaDeTexto(nombre, 2, 24);
}

// --- Los problemas, en palabras de todos los días ---------------------------------------

const mayuscula = (texto: string) => texto.charAt(0).toUpperCase() + texto.slice(1);

/**
 * Lo que no se lee, sin números: para la vista sencilla del editor. Los números («da 1.5 y hace
 * falta 4.5») quedan en Ajustes avanzados, que es donde se eligen los colores uno por uno.
 */
export function problemasSencillos(estilo: EstiloApp): string[] {
  const frases = new Set<string>();
  for (const r of evaluarContraste(estilo.colores, estilo.contraste)) {
    if (r.cumple) continue;
    frases.add(
      r.par.tipo === "directo"
        ? `${mayuscula(nombreDeToken(r.par.texto))} no se vería bien sobre ${nombreDeToken(r.par.fondo)}`
        : `${mayuscula(nombreDeToken(r.par.texto))} no se vería bien sobre su propio fondo suave`,
    );
  }
  for (const f of evaluarPaletaMapa(estilo)) {
    if (f.cumple) continue;
    if (f.id.startsWith("nombres-"))
      frases.add("Los nombres del mapa no se leerían bien con estos colores");
    else if (f.id.startsWith("calle-"))
      frases.add("Las calles no se verían bien con estos colores");
    else frases.add("Los avisos no se verían bien sobre el mapa con estos colores");
  }
  return [...frases];
}

// --- El color válido más cercano -------------------------------------------------------

function cumpleTodo(estilo: EstiloApp): boolean {
  return (
    evaluarContraste(estilo.colores, estilo.contraste).every((r) => r.cumple) &&
    fallosDePaletaMapa(estilo).length === 0
  );
}

export interface SugerenciaColor {
  token: TokenColor;
  /** Cuál es el color que conviene cambiar y por qué, en palabras simples. */
  motivo: string;
  actual: string;
  sugerido: string;
}

/**
 * El color más parecido que sí cumple. Se acerca el color al blanco o al negro (lo que antes
 * resuelva) en pasos de 2 %; se devuelve el primero con el que todo el estilo —pares de la
 * app y paleta del mapa— cumple. `null` si ni llegando al extremo se arregla (el problema es
 * de otro color).
 */
export function sugerirColor(estilo: EstiloApp, token: TokenColor): string | null {
  const original = estilo.colores[token];
  let mejor: string | null = null;
  for (const destino of ["#ffffff", "#000000"] as const) {
    for (let k = 0.02; k <= 1.0001; k += 0.02) {
      const candidato = mezclar(destino, original, Math.min(1, k));
      if (cumpleTodo({ ...estilo, colores: { ...estilo.colores, [token]: candidato } })) {
        const distancia = k;
        if (mejor === null || distancia < distanciaDe(mejor, original, destino)) mejor = candidato;
        break;
      }
    }
  }
  return mejor;
}

function distanciaDe(candidato: string, original: string, destino: string): number {
  // Menor mezcla = más cerca del original: se compara con la mezcla de este destino.
  for (let k = 0.02; k <= 1.0001; k += 0.02) {
    if (mezclar(destino, original, Math.min(1, k)) === candidato) return k;
  }
  return 2;
}

/** Sugerencias, una por color que conviene cambiar, para los pares que no se leen. */
export function sugerenciasDeColor(estilo: EstiloApp): SugerenciaColor[] {
  const vistos = new Set<TokenColor>();
  const salida: SugerenciaColor[] = [];
  for (const r of evaluarContraste(estilo.colores, estilo.contraste)) {
    if (r.cumple) continue;
    const token = r.par.texto;
    if (vistos.has(token)) continue;
    vistos.add(token);
    const sugerido = sugerirColor(estilo, token);
    if (sugerido) {
      salida.push({
        token,
        motivo: `${nombreDeToken(token)} no se lee bien (${describirPar(r.par)}: ${r.razon.toFixed(1)} de ${r.minimo})`,
        actual: estilo.colores[token],
        sugerido,
      });
    }
  }
  // Si los pares de la app están bien pero el mapa no, el texto principal es lo que más ayuda.
  if (salida.length === 0 && fallosDePaletaMapa(estilo).length > 0) {
    for (const token of ["texto", "info", "marca"] as const) {
      const sugerido = sugerirColor(estilo, token);
      if (sugerido && sugerido !== estilo.colores[token]) {
        salida.push({
          token,
          motivo: "Para que el mapa se lea (nombres, calles o avisos)",
          actual: estilo.colores[token],
          sugerido,
        });
        break;
      }
    }
  }
  return salida;
}

export { CLAVE_ESTILOS_PROPIOS, borrarEstilosPropios } from "./claves";
