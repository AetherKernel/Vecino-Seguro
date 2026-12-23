import { mezclar, razonContraste } from "@/lib/estilos/contraste";
import { COLORES_CATEGORIA } from "@/lib/estilos/fijos";
import type { EstiloApp } from "@/lib/estilos/tipos";

/**
 * Paleta del mapa base (ADR-119). El mapa es vectorial, así que sus colores no los decide
 * OpenFreeMap sino el estilo de la app: esta paleta sale de los colores del estilo y se aplica
 * sobre el estilo del mapa al cargarlo (recolorear.ts). Así los nombres de calles y distritos
 * se leen igual en los cinco estilos y en los que cree la gente.
 *
 * Funciones puras sobre `#rrggbb`. Lo que se garantiza está en `evaluarPaletaMapa` y lo vigila
 * paleta.test.ts.
 */

export interface PaletaMapa {
  /** Suelo: el fondo de todo el mapa. */
  fondo: string;
  agua: string;
  parque: string;
  edificio: string;
  calleMenor: string;
  calleMedia: string;
  calleMayor: string;
  /** Borde de las calles: se funde con el suelo y las separa del resto. */
  calleBorde: string;
  sendero: string;
  ferrocarril: string;
  limite: string;
  /** Nombres de distritos, calles, agua y lugares. */
  texto: string;
  /** Contorno de los nombres: separa las letras de las calles que pasan debajo. */
  halo: string;
}

type DatosDeEstilo = Pick<EstiloApp, "colores" | "contraste" | "esquema">;

/** Cuánto del color del texto se mezcla con el suelo para dibujar cada tipo de calle. */
const CALLES = {
  oscuro: { mayor: 0.6, media: 0.42, menor: 0.28 },
  // Texto oscuro sobre un suelo claro: se necesita más tinta para llegar al mismo contraste.
  claro: { mayor: 0.74, media: 0.52, menor: 0.36 },
  alto: { mayor: 0.85, media: 0.62, menor: 0.42 },
} as const;

function esquemaDe(estilo: DatosDeEstilo): "claro" | "oscuro" {
  return estilo.esquema === "claro" ? "claro" : "oscuro";
}

export function paletaMapa(estilo: DatosDeEstilo): PaletaMapa {
  const { colores, contraste } = estilo;
  const alto = contraste === "alto";
  // El agua y los parques son un velo de color sobre el suelo; en Alto contraste, más suave,
  // para que el texto llegue a 7:1 también sobre ellos.
  const velo = alto ? 0.5 : 1;
  const c = alto ? CALLES.alto : CALLES[esquemaDe(estilo)];
  const suelo = colores.fondo;
  const texto = colores.texto;
  return {
    fondo: suelo,
    agua: mezclar(colores.info, suelo, 0.22 * velo),
    parque: mezclar(colores.marca, suelo, 0.14 * velo),
    edificio: mezclar(texto, suelo, 0.07),
    calleMenor: mezclar(texto, suelo, c.menor),
    calleMedia: mezclar(texto, suelo, c.media),
    calleMayor: mezclar(texto, suelo, c.mayor),
    calleBorde: suelo,
    sendero: mezclar(texto, suelo, 0.22),
    ferrocarril: mezclar(texto, suelo, 0.2),
    limite: mezclar(texto, suelo, 0.45),
    texto,
    halo: suelo,
  };
}

export interface ResultadoPaleta {
  id: string;
  /** Frase para quien edita un estilo, en palabras de todos los días. */
  descripcion: string;
  razon: number;
  minimo: number;
  cumple: boolean;
}

const SUELOS: [keyof PaletaMapa, string][] = [
  ["fondo", "el suelo del mapa"],
  ["agua", "el agua"],
  ["parque", "los parques"],
];

/** Lo que el sistema garantiza del mapa: nombres 4.5:1 (7:1 en Alto contraste), calles principales 3:1 (4.5:1), avisos 3:1. */
export function evaluarPaletaMapa(estilo: DatosDeEstilo): ResultadoPaleta[] {
  const p = paletaMapa(estilo);
  const alto = estilo.contraste === "alto";
  const minTexto = alto ? 7 : 4.5;
  const minCalle = alto ? 4.5 : 3;
  const salida: ResultadoPaleta[] = [];
  const agregar = (id: string, descripcion: string, a: string, b: string, minimo: number) => {
    const razon = razonContraste(a, b);
    salida.push({ id, descripcion, razon, minimo, cumple: razon >= minimo });
  };
  for (const [clave, nombre] of SUELOS) {
    agregar(`nombres-${clave}`, `Los nombres sobre ${nombre}`, p.texto, p[clave], minTexto);
    agregar(
      `calle-mayor-${clave}`,
      `Las calles principales sobre ${nombre}`,
      p.calleMayor,
      p[clave],
      minCalle,
    );
  }
  agregar("calle-menor", "Las calles chicas sobre el suelo del mapa", p.calleMenor, p.fondo, 1.8);
  for (const [id, color] of Object.entries(COLORES_CATEGORIA[estilo.esquema])) {
    for (const [clave, nombre] of SUELOS) {
      agregar(`aviso-${id}-${clave}`, `Los avisos de ${id} sobre ${nombre}`, color, p[clave], 3);
    }
  }
  return salida;
}

/** Las que fallan, en el orden de la lista. */
export function fallosDePaletaMapa(estilo: DatosDeEstilo): ResultadoPaleta[] {
  return evaluarPaletaMapa(estilo).filter((r) => !r.cumple);
}
