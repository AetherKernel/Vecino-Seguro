/**
 * Cómo llega la cámara del mapa a lo que se pidió: un aviso, un distrito o la ubicación. Función pura: quien
 * mueve el mapa es `Seguir` (MapaMapLibre.tsx).
 */

/** Mitad de lo que siempre queda libre sobre la hoja de detalle, que ocupa como mucho el 85 % (`max-h-[85dvh]`). */
const MEDIA_FRANJA = 0.075;
/** Sitio para el aviso elegido con su halo abierto. */
const AIRE = 40;

/**
 * Desde aquí un aviso se ve en su cuadra, con su círculo de 80 m alrededor. Más lejos solo se sabe el distrito, y
 * vale la pena acercarse. El mapa de respaldo cuenta un nivel más para lo mismo (teselas de 256 px).
 */
export const ZOOM_SE_VE = 15;

/** Si el aviso ya se ve bien, abrirlo no mueve el mapa: así se leen varios vecinos sin un vuelo por cada uno (ADR-151). */
export function yaSeVe({
  punto,
  mapa,
  margen,
  zoom,
  zoomMinimo = ZOOM_SE_VE,
}: {
  /** Dónde cae ahora, desde la esquina del mapa. */
  punto: { x: number; y: number };
  mapa: { width: number; height: number };
  margen: { arriba: number; abajo: number };
  zoom: number;
  zoomMinimo?: number;
}): boolean {
  return (
    zoom >= zoomMinimo &&
    punto.x >= AIRE &&
    punto.x <= mapa.width - AIRE &&
    punto.y >= margen.arriba + AIRE &&
    punto.y <= mapa.height - margen.abajo - AIRE
  );
}

export interface Trayecto {
  /** `volar` (`flyTo`) centra primero y se acerca después; `deslizar` (`easeTo`) no toca el acercamiento. */
  modo: "volar" | "deslizar";
  duration: number;
  /** Dónde queda el destino respecto al centro de la parte libre del mapa, en px. */
  offset: [number, number];
}

export function trazarTrayecto({
  mapa,
  margen,
  altoPantalla,
  destino,
  cambioDeZoom,
  conHoja,
}: {
  /** El recuadro del mapa en la pantalla. */
  mapa: { top: number; bottom: number; width: number; height: number };
  /** Lo que tapan los filtros y los créditos: MapLibre centra en lo que queda libre. */
  margen: { arriba: number; abajo: number };
  altoPantalla: number;
  /** Dónde cae ahora el destino, desde la esquina del mapa. */
  destino: { x: number; y: number };
  cambioDeZoom: number;
  /** La hoja de detalle va a subir sobre el mapa. */
  conHoja: boolean;
}): Trayecto {
  const medioLibre = margen.arriba + (mapa.height - margen.arriba - margen.abajo) / 2;
  const distancia = Math.hypot(destino.x - mapa.width / 2, destino.y - medioLibre);
  // Al acercarse, `easeTo` aleja primero el punto del centro, hasta sacarlo de la pantalla. Volar no, pero
  // entre dos avisos vecinos se alejaría y se volvería a acercar sin necesidad.
  const deslizar = Math.abs(cambioDeZoom) < 0.5 && distancia <= Math.max(mapa.width, mapa.height);
  const aLaVista = mapa.bottom > 0 && mapa.top < altoPantalla;
  const medio = mapa.top + medioLibre;
  // Lo más arriba que dejan los filtros y la pantalla: cuánto mide la hoja depende del aviso y todavía no se
  // sabe. En un mapa bajo (teléfono acostado) los filtros caben en una fila y se queda en el medio.
  const y = Math.min(
    Math.max(Math.min(mapa.top + margen.arriba + AIRE, medio), altoPantalla * MEDIA_FRANJA),
    mapa.bottom - AIRE,
  );
  return {
    modo: deslizar ? "deslizar" : "volar",
    // Con el mapa fuera de la pantalla no hay nada que mirar, y dibujarlo le quitaría cuadros a la hoja.
    duration: !aLaVista ? 0 : deslizar ? 400 : 600,
    offset: [0, conHoja ? Math.round(y - medio) : 0],
  };
}
