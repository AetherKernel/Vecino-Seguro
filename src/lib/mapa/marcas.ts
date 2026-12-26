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

/** Radios del disco de un grupo, en px: hasta 9 avisos, hasta 49 y más. */
export const RADIOS_GRUPO = [16, 20, 26] as const;

/** El disco de un grupo de avisos. Su número lo escribe el mapa encima, en la misma capa. */
export function imagenDeGrupo(
  radio: number,
  color: string,
  contorno: string,
  densidad: number,
): ImagenMarca {
  return pintarDisco(radio, 2, color, contorno, densidad, { lado: 24, lineas: [] });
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
