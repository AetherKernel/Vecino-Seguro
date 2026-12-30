/**
 * Cómo llega la cámara del mapa a lo que se pidió: un aviso, un distrito o la ubicación. Función pura: quien
 * mueve el mapa es `Seguir` (MapaMapLibre.tsx).
 */

/**
 * Cuánto de la pantalla tapa la hoja de detalle en el teléfono. Se abre a media altura, con el mapa encima; en una
 * pantalla baja sube entera (`max-h-[85dvh]`), porque a la mitad no cabría ni la descripción (ADR-151).
 */
export const HOJA = { media: 0.45, entera: 0.85 };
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

/**
 * Con el mapa oculto (la pantalla de los términos lo deja montado, de 0×0) no se vuela: Leaflet divide entre su
 * tamaño y se cae. Se coloca sin animación, y al aparecer ya está en su sitio.
 */
export const puedeVolar = (tamano: { x: number; y: number }, animar: boolean): boolean =>
  animar && Math.max(tamano.x, tamano.y) > 0;

/**
 * Si donde quedó el mapa de respaldo es a donde la pantalla lo mandó. Leaflet avisa igual de un vuelo suyo que de un
 * gesto: sin esto, el primer vuelo contaba como movido por la persona y los avisos que llegaban después no se
 * encuadraban. Al parar redondea al píxel y, sin animación, al nivel entero: de ahí los márgenes.
 */
export const llegoAlDestino = (
  destino: { zoom: number },
  ahora: { zoom: number; lejosPx: number },
): boolean => Math.abs(ahora.zoom - destino.zoom) <= 0.5 && ahora.lejosPx <= 2;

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
  hoja,
}: {
  /** El recuadro del mapa en la pantalla. */
  mapa: { top: number; bottom: number; width: number; height: number };
  /** Lo que tapan los filtros y los créditos: MapLibre centra en lo que queda libre. */
  margen: { arriba: number; abajo: number };
  altoPantalla: number;
  /** Dónde cae ahora el destino, desde la esquina del mapa. */
  destino: { x: number; y: number };
  cambioDeZoom: number;
  /** Qué parte de la pantalla va a tapar la hoja de detalle, desde abajo (`HOJA`); 0 si no sube. */
  hoja: number;
}): Trayecto {
  const medioLibre = margen.arriba + (mapa.height - margen.arriba - margen.abajo) / 2;
  const distancia = Math.hypot(destino.x - mapa.width / 2, destino.y - medioLibre);
  // Al acercarse, `easeTo` aleja primero el punto del centro, hasta sacarlo de la pantalla. Volar no, pero
  // entre dos avisos vecinos se alejaría y se volvería a acercar sin necesidad.
  const deslizar = Math.abs(cambioDeZoom) < 0.5 && distancia <= Math.max(mapa.width, mapa.height);
  const aLaVista = mapa.bottom > 0 && mapa.top < altoPantalla;
  const medio = mapa.top + medioLibre;
  // En medio de lo que se ve del mapa: bajo los filtros y sobre la hoja. Si ahí no cabe (teléfono acostado), en
  // medio de la franja que la hoja deja libre.
  const techo = Math.max(mapa.top + margen.arriba, 0);
  const suelo = Math.min(mapa.bottom - margen.abajo, altoPantalla * (1 - hoja));
  const y =
    suelo - techo >= AIRE
      ? (techo + suelo) / 2
      : Math.min(Math.max(Math.min(mapa.top + margen.arriba + AIRE, medio), (altoPantalla * (1 - hoja)) / 2), mapa.bottom - AIRE);
  return {
    modo: deslizar ? "deslizar" : "volar",
    // Con el mapa fuera de la pantalla no hay nada que mirar, y dibujarlo le quitaría cuadros a la hoja.
    duration: !aLaVista ? 0 : deslizar ? 400 : 600,
    offset: [0, hoja > 0 ? Math.round(y - medio) : 0],
  };
}
