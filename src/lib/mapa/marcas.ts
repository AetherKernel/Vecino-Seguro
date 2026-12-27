import { CATEGORIAS } from "@/lib/categorias";
import { razonContraste } from "@/lib/estilos/contraste";
import type { IdCategoria } from "@/lib/tipos";

/**
 * El punto de un aviso en el mapa: un disco del color de su categoría con su icono dentro
 * (ADR-128). El color solo no basta: el de Infraestructura se parece al de la marca y no todas las
 * personas distinguen los tres.
 *
 * Funciones puras. La imagen para MapLibre se calcula aquí, sin `<canvas>`: hay navegadores que
 * alteran lo que se lee de un lienzo para que no identifique al teléfono, y el punto saldría roto.
 */

type Punto = readonly [number, number];

/** Arco de circunferencia como línea quebrada; ángulos en grados, en el sentido del reloj. */
function arco(cx: number, cy: number, r: number, desde: number, hasta: number): Punto[] {
  const pasos = 18;
  return Array.from({ length: pasos + 1 }, (_, i) => {
    const a = ((desde + ((hasta - desde) * i) / pasos) * Math.PI) / 180;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)] as const;
  });
}

/**
 * Los mismos dibujos que `Icono` (alerta, foco y sismo, en su cuadro de 24×24) hechos con líneas
 * rectas. El círculo del icono de alerta es el propio disco. `lado`: cuánto mide el cuadro de 24
 * dentro del punto, en px.
 */
interface Dibujo {
  lado: number;
  lineas: readonly (readonly Punto[])[];
}
const DIBUJOS: Record<IdCategoria, Dibujo> = {
  actividad_sospechosa: {
    lado: 27,
    lineas: [
      [
        [12, 7.6],
        [12, 12.4],
      ],
      [
        [12, 16],
        [12.01, 16],
      ],
    ],
  },
  infraestructura: {
    lado: 16,
    lineas: [
      [
        [9, 17.6],
        [15, 17.6],
      ],
      [
        [10, 21],
        [14, 21],
      ],
      [[9.3, 15.1], ...arco(12, 9, 6, 125.5, 414.5), [14.7, 15.1]],
    ],
  },
  sismo_sentido: {
    lado: 18,
    lineas: [
      [
        [2, 12],
        [5.2, 12],
        [7.3, 6],
        [10.3, 18.5],
        [12.7, 10],
        [14.5, 14.6],
        [15.8, 12],
        [22, 12],
      ],
    ],
  },
};

/** Radio del disco y ancho de su contorno, en px. */
export const RADIO_PUNTO = 11;
const CONTORNO = 2.5;
const GROSOR = 1.8;
/** Lado de la imagen completa, con 1 px libre para el borde suavizado. */
const anchoDe = (radio: number, borde: number) => 2 * Math.ceil(radio + borde + 0.5);
export const LADO_MARCA = anchoDe(RADIO_PUNTO, CONTORNO);

/** El icono de la categoría para el mapa de respaldo (Leaflet), con el color del texto que lo rodea. */
export function svgDeCategoria(id: IdCategoria): string {
  const { lado, lineas } = DIBUJOS[id];
  const d = lineas
    .map((l) => "M" + l.map(([x, y]) => `${+x.toFixed(2)} ${+y.toFixed(2)}`).join("L"))
    .join("");
  const grosor = +((GROSOR * 24) / lado).toFixed(2);
  return `<svg viewBox="0 0 24 24" width="${lado}" height="${lado}" fill="none" stroke="currentColor" stroke-width="${grosor}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
}

/** Al cuadrado: se llama por cada píxel y cada trazo, y así solo hace falta una raíz al final. */
function distancia2ASegmento(x: number, y: number, a: Punto, b: Punto): number {
  const ax = a[0];
  const ay = a[1];
  const dx = b[0] - ax;
  const dy = b[1] - ay;
  const largo = dx * dx + dy * dy;
  const t = largo === 0 ? 0 : Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / largo));
  const ex = x - ax - t * dx;
  const ey = y - ay - t * dy;
  return ex * ex + ey * ey;
}

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

export interface ImagenMarca {
  width: number;
  height: number;
  /** RGBA sin premultiplicar, como lo pide `addImage` de MapLibre. */
  data: Uint8ClampedArray;
}

/**
 * La imagen del punto: disco de `color`, y contorno e icono de `contorno` (el fondo del estilo, que
 * contrasta 3:1 o más con las categorías; lo vigila `evaluarPaletaMapa`). `densidad`: píxeles por px.
 */
export function imagenDeCategoria(
  id: IdCategoria,
  color: string,
  contorno: string,
  densidad: number,
): ImagenMarca {
  return pintarDisco(RADIO_PUNTO, CONTORNO, color, contorno, densidad, DIBUJOS[id]);
}

function pintarDisco(
  radio: number,
  borde: number,
  color: string,
  contorno: string,
  densidad: number,
  { lado: ladoIcono, lineas }: Dibujo,
): ImagenMarca {
  const ancho = anchoDe(radio, borde);
  const lado = ancho * densidad;
  const data = new Uint8ClampedArray(lado * lado * 4);
  const escala = ladoIcono / 24;
  const relleno = rgb(color);
  const tinta = rgb(contorno);
  // Cuánto de un píxel cubre una forma cuyo borde está a `d` px hacia adentro.
  const cubre = (d: number) => Math.max(0, Math.min(1, d * densidad + 0.5));
  for (let fila = 0; fila < lado; fila++) {
    for (let col = 0; col < lado; col++) {
      const x = (col + 0.5) / densidad - ancho / 2;
      const y = (fila + 0.5) / densidad - ancho / 2;
      const r = Math.sqrt(x * x + y * y);
      const alfa = cubre(radio + borde - r);
      if (alfa === 0) continue;
      let enTinta = 1 - cubre(radio - r);
      if (enTinta < 1) {
        const ix = x / escala + 12;
        const iy = y / escala + 12;
        let d2 = Infinity;
        for (const linea of lineas) {
          for (let i = 1; i < linea.length; i++) {
            d2 = Math.min(d2, distancia2ASegmento(ix, iy, linea[i - 1]!, linea[i]!));
          }
        }
        enTinta = Math.max(enTinta, cubre(GROSOR / 2 - Math.sqrt(d2) * escala));
      }
      const p = (fila * lado + col) * 4;
      for (let k = 0; k < 3; k++) data[p + k] = relleno[k]! * (1 - enTinta) + tinta[k]! * enTinta;
      data[p + 3] = 255 * alfa;
    }
  }
  return { width: lado, height: lado, data };
}

// --- Grupos -------------------------------------------------------------------------------
/*
 * Un grupo dice qué hay dentro: un aro con un arco por tipo, en proporción y con el color de cada categoría, y
 * debajo del número el icono de cada tipo presente, para que no dependa solo del color.
 */

/** Radio total del disco de un grupo, en px: hasta 9 avisos, hasta 49 y más. El chico ya mide más de 44. */
export const RADIOS_GRUPO = [23, 26, 30] as const;
/** En cuántas partes se reparte el aro. Pocas: cada reparto distinto es una imagen más. */
export const PARTES_ARO = 12;

/** El orden de los arcos y de los iconos: el del catálogo. */
const TIPOS = CATEGORIAS.map((c) => c.id);

/** Lo que MapLibre suma en cada grupo: cuántos avisos tiene de cada tipo (`c0`, `c1`, `c2`). */
export const SUMAS_DE_GRUPO: Record<string, [unknown, unknown]> = Object.fromEntries(
  TIPOS.map((id, i) => [`c${i}`, ["+", ["case", ["==", ["get", "categoria"], id], 1, 0]]]),
);

/**
 * El nombre de la imagen de cada grupo, como expresión de MapLibre: `grupo-<tamaño>-<c0>-<c1>-<c2>`, con las
 * partes del aro de cada tipo. Un tipo presente tiene al menos una parte, aunque sea uno entre cientos.
 */
export function nombreDeGrupo(): unknown[] {
  return [
    "concat",
    "grupo-",
    ["step", ["get", "point_count"], "0", 10, "1", 50, "2"],
    ...TIPOS.flatMap((_, i) => [
      "-",
      [
        "case",
        [">", ["get", `c${i}`], 0],
        ["max", 1, ["round", ["/", ["*", ["get", `c${i}`], PARTES_ARO], ["get", "point_count"]]]],
        0,
      ],
    ]),
  ];
}

export interface Grupo {
  radio: number;
  /** Partes del aro de cada tipo, en el orden del catálogo. */
  partes: number[];
}

/** `null` si ese nombre no es de un grupo: MapLibre también pide por aquí las imágenes del mapa base. */
export function leerNombreDeGrupo(nombre: string): Grupo | null {
  const hallado = /^grupo-([0-2])-(\d+)-(\d+)-(\d+)$/.exec(nombre);
  if (!hallado) return null;
  const [, tamano, ...partes] = hallado;
  return { radio: RADIOS_GRUPO[Number(tamano)]!, partes: partes.map(Number) };
}

export interface ColoresDeGrupo {
  disco: string;
  /** El fondo del estilo: rodea el aro y separa sus arcos (3:1 o más con las categorías). */
  contorno: string;
  /** El color del número: el de un icono cuyo color no llegaría a 3:1 sobre el disco. */
  texto: string;
  categorias: Record<IdCategoria, string>;
}

/** Contorno de fuera, ancho del aro, separación con el disco y hueco entre dos arcos, en px. */
const BORDE_GRUPO = 1.5;
export const ANCHO_ARO = 4.5;
const SEPARACION = 0.75;
const HUECO = 1.5;
/** Iconos bajo el número: su lado, a cuánto del centro van y cada cuánto, en px. */
const LADO_ICONO = 8;
export const ICONOS_Y = 7.5;
export const PASO_ICONOS = 9.5;
const GROSOR_ICONO = 1.5;

/** Las líneas del icono de una categoría, centradas y a `LADO_ICONO` px en su lado más largo. */
function iconoChico(id: IdCategoria): Punto[][] {
  const puntos = DIBUJOS[id].lineas.flat();
  const xs = puntos.map((p) => p[0]);
  const ys = puntos.map((p) => p[1]);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  const escala = LADO_ICONO / Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
  return DIBUJOS[id].lineas.map((l) => l.map(([x, y]) => [(x - cx) * escala, (y - cy) * escala] as const));
}

export function imagenDeGrupo({ radio, partes }: Grupo, colores: ColoresDeGrupo, densidad: number): ImagenMarca {
  const ancho = 2 * Math.ceil(radio + 0.5);
  const lado = ancho * densidad;
  const data = new Uint8ClampedArray(lado * lado * 4);
  const fuera = radio - BORDE_GRUPO;
  const dentro = fuera - ANCHO_ARO;
  const disco = dentro - SEPARACION;
  const contorno = rgb(colores.contorno);
  const relleno = rgb(colores.disco);
  const cubre = (d: number) => Math.max(0, Math.min(1, d * densidad + 0.5));
  const mezclar = (a: number[], b: number[], t: number) => a.map((v, k) => v * (1 - t) + b[k]! * t);

  const presentes = TIPOS.map((id, i) => ({ id, parte: partes[i] ?? 0 })).filter((t) => t.parte > 0);
  const total = presentes.reduce((n, t) => n + t.parte, 0);
  let acumulado = 0;
  const arcos = presentes.map(({ id, parte }) => {
    const desde = (acumulado / total) * 2 * Math.PI;
    acumulado += parte;
    return { id, desde, hasta: (acumulado / total) * 2 * Math.PI, color: rgb(colores.categorias[id]) };
  });
  const iconos = presentes.map(({ id }, i) => {
    const color = colores.categorias[id];
    const x0 = (i - (presentes.length - 1) / 2) * PASO_ICONOS;
    return {
      color: rgb(razonContraste(color, colores.disco) >= 3 ? color : colores.texto),
      lineas: iconoChico(id).map((l) => l.map(([x, y]) => [x + x0, y + ICONOS_Y] as const)),
    };
  });

  for (let fila = 0; fila < lado; fila++) {
    for (let col = 0; col < lado; col++) {
      const x = (col + 0.5) / densidad - ancho / 2;
      const y = (fila + 0.5) / densidad - ancho / 2;
      const r = Math.sqrt(x * x + y * y);
      const alfa = cubre(radio - r);
      if (alfa === 0) continue;

      // El aro: desde las 12, en el sentido del reloj.
      const angulo = (Math.atan2(x, -y) + 2 * Math.PI) % (2 * Math.PI);
      const arco = arcos.find((a) => angulo < a.hasta) ?? arcos.at(-1);
      let aro = arco?.color ?? contorno;
      if (arco && arcos.length > 1) {
        const alBorde = Math.min(angulo - arco.desde, arco.hasta - angulo) * r;
        aro = mezclar(contorno, aro, cubre(alBorde - HUECO / 2));
      }
      // De dentro hacia fuera: disco, separación, aro y contorno.
      let color = mezclar(contorno, relleno, cubre(disco - r));
      color = mezclar(color, aro, cubre(r - dentro));
      color = mezclar(color, contorno, cubre(r - fuera));

      if (r < disco) {
        for (const icono of iconos) {
          let d2 = Infinity;
          for (const linea of icono.lineas) {
            for (let i = 1; i < linea.length; i++) d2 = Math.min(d2, distancia2ASegmento(x, y, linea[i - 1]!, linea[i]!));
          }
          color = mezclar(color, icono.color, cubre(GROSOR_ICONO / 2 - Math.sqrt(d2)));
        }
      }
      const p = (fila * lado + col) * 4;
      for (let k = 0; k < 3; k++) data[p + k] = color[k]!;
      data[p + 3] = 255 * alfa;
    }
  }
  return { width: lado, height: lado, data };
}
