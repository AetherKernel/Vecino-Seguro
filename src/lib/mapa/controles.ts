/**
 * Dónde van el zoom y la brújula de los dos mapas, con una sola regla: cada uno va al primer sitio de su lista que no
 * toca los filtros ni el botón de ubicación. Los filtros se miden en la pantalla (`observarReparto`), así que vale para
 * cualquier tamaño de mapa y de letra.
 */

/** Un recuadro sobre el mapa, en px desde los bordes derecho y de abajo. */
export interface Recuadro {
  derecha: number;
  abajo: number;
  ancho: number;
  alto: number;
}

export interface MapaMedido {
  ancho: number;
  alto: number;
  /** El tamaño de la letra base, en px. */
  rem: number;
  /** La tira de tipos. */
  tira: Recuadro;
  /** El botón de la fecha. Con el mapa angosto para la letra (14 rem) baja a una segunda fila. */
  fecha: Recuadro;
}

export interface Reparto {
  zoom: Recuadro;
  brujula: Recuadro;
  /** El + encima del −; si no, lado a lado. */
  apilado: boolean;
}

/** El + y el − con su borde, y la brújula, que es un solo botón. */
const LARGO = 90;
const CORTO = 46;
const HUECO = 8;
/** Lo menos que se deja entre dos cosas, a lo ancho y a lo alto. */
const ROCE = 4;
const ROCE_ALTO = 0.5;
/** El botón de ubicación: 44 px a 0,75 rem de la derecha y 2,25 rem de abajo (`bottom-9 right-3`). */
const UBICACION = 44;

const chocan = (a: Recuadro, b: Recuadro) =>
  a.derecha < b.derecha + b.ancho + ROCE &&
  b.derecha < a.derecha + a.ancho + ROCE &&
  a.abajo < b.abajo + b.alto + ROCE_ALTO &&
  b.abajo < a.abajo + a.alto + ROCE_ALTO;

/** `alFinal`: la columna del mapa ligero, que no tiene brújula, va sobre el botón de ubicación y no bajo los filtros. */
export function repartir({ ancho, alto, rem, tira, fecha }: MapaMedido, alFinal = false): Reparto {
  const margen = 0.75 * rem;
  const ubicacion: Recuadro = { derecha: margen, abajo: 2.25 * rem, ancho: UBICACION, alto: UBICACION };
  const sobreUbicacion = ubicacion.abajo + UBICACION;
  const juntoAUbicacion = margen + UBICACION + 0.5 * rem;
  const dosFilas = fecha.abajo + fecha.alto <= tira.abajo;

  const primerLibre = (sitios: readonly Recuadro[], ocupado: readonly Recuadro[]) =>
    sitios.find(
      (s) =>
        s.abajo >= ROCE &&
        s.abajo + s.alto <= alto &&
        s.derecha + s.ancho <= ancho &&
        !ocupado.some((o) => chocan(s, o)),
    );

  const enFila = { ancho: LARGO, alto: CORTO };
  const enColumna = { ancho: CORTO, alto: LARGO };
  const columna: Recuadro = {
    ...enColumna,
    derecha: margen,
    abajo: alFinal ? sobreUbicacion + 2.25 * rem : alto - 2 * rem - tira.alto - LARGO,
  };
  const bajoLaColumna: Recuadro = { ancho: CORTO, alto: CORTO, derecha: margen, abajo: columna.abajo - HUECO - CORTO };
  const fila: Recuadro = { ...enFila, derecha: margen, abajo: sobreUbicacion + HUECO };
  // A 76 px de abajo no tapa el texto del primer renglón de los créditos (a 58–74 px).
  const junto: Recuadro = { ...enFila, derecha: juntoAUbicacion, abajo: Math.max(ubicacion.abajo, 76) };
  const apilado: Recuadro = { ...enColumna, derecha: juntoAUbicacion, abajo: tira.abajo - ROCE - LARGO };

  const pegado: Recuadro = { ...fila, abajo: sobreUbicacion + 2 };
  // `junto` queda a la altura de las pastillas: va antes solo si encima de él cabe una, debajo de la fecha.
  const cabeUnaPastilla = fecha.abajo >= junto.abajo + 2 * CORTO;

  const ocupado = [tira, fecha, ubicacion];
  // La columna reserva el sitio de la brújula: al girar el mapa, el zoom no se corre bajo el dedo.
  const conAire = alFinal
    ? { ...columna, alto: LARGO + HUECO }
    : { ...bajoLaColumna, abajo: bajoLaColumna.abajo - HUECO, alto: CORTO + LARGO + 2 * HUECO };
  const cabeLaColumna = !dosFilas && primerLibre([conAire], ocupado);
  if (cabeLaColumna) return { zoom: columna, brujula: bajoLaColumna, apilado: true };

  const zoom =
    primerLibre(
      dosFilas
        ? // En fila quedaría a media altura, tapando el centro: primero, al lado de la fecha.
          [
            { ...fila, abajo: fecha.abajo + fecha.alto - CORTO },
            ...(cabeUnaPastilla ? [junto, pegado] : [pegado, junto]),
            apilado,
          ]
        : [fila, junto, apilado],
      ocupado,
    ) ?? junto;

  const uno = { ancho: CORTO, alto: CORTO };
  const alLadoDelZoom: Recuadro = { ...uno, derecha: zoom.derecha + zoom.ancho + HUECO, abajo: zoom.abajo };
  const bajoUbicacion: Recuadro = { ...uno, derecha: margen, abajo: ubicacion.abajo - ROCE - CORTO };
  const brujula =
    primerLibre(
      [
        { ...uno, derecha: margen, abajo: sobreUbicacion + ROCE },
        // Bajo el botón de ubicación se abren los créditos; al lado de un zoom corrido están las pastillas.
        ...(zoom.derecha === margen ? [alLadoDelZoom, bajoUbicacion] : [bajoUbicacion, alLadoDelZoom]),
        { ...uno, derecha: juntoAUbicacion, abajo: ubicacion.abajo },
      ],
      [...ocupado, zoom],
    ) ?? alLadoDelZoom;
  return { zoom, brujula, apilado: zoom.alto > zoom.ancho };
}
