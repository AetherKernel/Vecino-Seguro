import type { Coordenada } from "@/lib/tipos";

/** Centro por defecto: Lima. */
export const CENTRO_LIMA: Coordenada = { lat: -12.05, lng: -77.03 };

export interface Encuadre {
  centro: Coordenada;
  zoom: number;
}

/** Con qué se calcula el encuadre inicial. */
export interface DatosEncuadre {
  usuario: Coordenada | null;
  avisos: readonly { coordenada: Coordenada }[];
}

export const SIN_DATOS_ENCUADRE: DatosEncuadre = { usuario: null, avisos: [] };

/**
 * El encuadre inicial usa la primera ubicación y los primeros avisos que llegan, y ahí se queda:
 * si siguiera cada lectura del GPS o cada recarga de la lista, el mapa se movería solo. Devuelve
 * el mismo objeto cuando no hay nada nuevo que fijar.
 */
export function fijarEncuadre(previo: DatosEncuadre, nuevo: DatosEncuadre): DatosEncuadre {
  const usuario = previo.usuario ?? nuevo.usuario;
  const avisos = previo.avisos.length > 0 ? previo.avisos : nuevo.avisos;
  const igual =
    usuario === previo.usuario && (avisos === previo.avisos || avisos.length === previo.avisos.length);
  return igual ? previo : { usuario, avisos };
}

/** Lo que se ve del mapa, en px: sin los filtros ni los créditos. */
export interface AreaLibre {
  ancho: number;
  alto: number;
}

/** Sin medida del mapa todavía (la primera pintada) se calcula con la de un teléfono chico. */
const ANCHO_PX = 320;
const ALTO_PX = 300;
const ZOOM_MAXIMO = 14;
const ZOOM_MINIMO = 9;
/** Con menos alto libre que esto (letra al doble en un teléfono chico) se aleja un nivel más. */
const POCO_ALTO_PX = 120;
const ZOOM_POR_DEFECTO = 12;
/** Los avisos a menos de esto se dibujan en un solo grupo: el `clusterRadius` del mapa. */
export const RADIO_GRUPO_PX = 60;
/** Lo que tiene que verse alrededor del centro de un grupo para poder tocarlo. */
const AIRE_GRUPO_PX = 12;

function percentil(ordenados: number[], p: number): number {
  const i = Math.min(ordenados.length - 1, Math.max(0, Math.round(p * (ordenados.length - 1))));
  return ordenados[i] as number;
}

export const aRad = (grados: number) => (grados * Math.PI) / 180;
/** Y de Mercator (en radianes) para una latitud. */
export const mercatorY = (lat: number) => Math.log(Math.tan(Math.PI / 4 + aRad(lat) / 2));

/** La caja que contiene los puntos, dejando fuera de cada lado la fracción `recorte`. */
function cajaDe(puntos: readonly Coordenada[], recorte: number, usuario: Coordenada | null) {
  const lats = puntos.map((p) => p.lat).sort((a, b) => a - b);
  const lngs = puntos.map((p) => p.lng).sort((a, b) => a - b);
  let minLat = lats.length ? percentil(lats, recorte) : (usuario as Coordenada).lat;
  let maxLat = lats.length ? percentil(lats, 1 - recorte) : minLat;
  let minLng = lngs.length ? percentil(lngs, recorte) : (usuario as Coordenada).lng;
  let maxLng = lngs.length ? percentil(lngs, 1 - recorte) : minLng;
  if (usuario) {
    minLat = Math.min(minLat, usuario.lat);
    maxLat = Math.max(maxLat, usuario.lat);
    minLng = Math.min(minLng, usuario.lng);
    maxLng = Math.max(maxLng, usuario.lng);
  }
  return {
    centro: { lat: (minLat + maxLat) / 2, lng: (minLng + maxLng) / 2 },
    anchoRad: aRad(maxLng - minLng),
    altoRad: mercatorY(maxLat) - mercatorY(minLat),
  };
}

/**
 * El acercamiento con el que `rad` radianes caben en `px`. MapLibre dibuja el mundo al doble que Leaflet
 * (512·2^z), y queda un 10 % de aire por lado para el círculo del grupo.
 */
const cabe = (px: number, rad: number) =>
  rad > 0 ? Math.log2((Math.max(60, px) * 0.8 * 2 * Math.PI) / (512 * rad)) : Infinity;

/**
 * Con los avisos más abiertos que el mapa libre, lo que hay que ver son sus grupos, que ocupan menos: el mismo
 * acercamiento, centrado en ellos. Alejarse un paso bajo el mínimo junta Lima en un solo grupo (V2-107). Si ni así
 * entran, se queda como estaba.
 */
function centrarEnGrupos(encuadre: Encuadre, puntos: readonly Coordenada[], usuario: Coordenada | null, libre: AreaLibre): Encuadre {
  const pxPorRad = (512 * 2 ** encuadre.zoom) / (2 * Math.PI);
  let faltan = puntos.map((p) => ({ p, x: aRad(p.lng) * pxPorRad, y: mercatorY(p.lat) * pxPorRad }));
  const grupos: Coordenada[] = [];
  for (let primero = faltan[0]; primero; primero = faltan[0]) {
    const { x, y } = primero;
    const cerca = (o: { x: number; y: number }) => Math.hypot(o.x - x, o.y - y) <= RADIO_GRUPO_PX;
    const juntos = faltan.filter(cerca);
    faltan = faltan.filter((o) => !cerca(o));
    const media = (de: (c: Coordenada) => number) => juntos.reduce((suma, o) => suma + de(o.p), 0) / juntos.length;
    grupos.push({ lat: media((c) => c.lat), lng: media((c) => c.lng) });
  }
  const { centro, anchoRad, altoRad } = cajaDe(grupos, 0, usuario);
  const entran =
    anchoRad * pxPorRad + 2 * AIRE_GRUPO_PX <= libre.ancho && altoRad * pxPorRad + 2 * AIRE_GRUPO_PX <= libre.alto;
  return entran ? { ...encuadre, centro } : encuadre;
}

/**
 * Dónde mira el mapa antes de que la persona lo mueva: lo que muestra a la vez los avisos de
 * la red y la ubicación de la persona si se conoce. Depende solo de lo que se sabe, no de en
 * qué orden llegaron los datos (antes seguía al primer aviso, que cambiaba según la carga).
 *
 *  - Sin avisos ni ubicación: Lima.
 *  - Con un solo punto: ese punto, a zoom 14.
 *  - Con varios: la caja que los contiene, con zoom suficiente para verla entera. Si hay 10 o más, el 10 % más
 *    lejano de cada lado queda fuera para que un aviso perdido no encoja todo, salvo que alcance con alejarse
 *    medio nivel: cortados por poco quedaban bajo un filtro (V2-107).
 *
 * Con `libre` (lo que no tapan los filtros ni los créditos) la caja se calcula con el tamaño real del mapa: en
 * el teléfono se aleja hasta que entra, porque un grupo bajo un filtro no se puede tocar (V2-107), y en una
 * pantalla grande se acerca en vez de abrir como si fuera un teléfono. Con muy poco alto libre se aleja un nivel
 * más: Lima queda en un solo grupo, pero se puede tocar (ADR-154). Si la caja no entra pero sus grupos sí, el
 * mapa se centra en los grupos.
 */
export function encuadreInicial(
  usuario: Coordenada | null,
  avisos: readonly { coordenada: Coordenada }[],
  libre?: AreaLibre | null,
): Encuadre {
  const puntos: Coordenada[] = avisos.map((a) => a.coordenada);
  if (puntos.length === 0 && !usuario) return { centro: CENTRO_LIMA, zoom: ZOOM_POR_DEFECTO };
  const minimo = libre && libre.alto < POCO_ALTO_PX ? ZOOM_MINIMO - 1 : ZOOM_MINIMO;
  const acotado = ({ centro, zoom }: Encuadre): Encuadre => ({
    centro,
    zoom: Math.min(ZOOM_MAXIMO, Math.max(minimo, zoom)),
  });
  const todos = encuadreDe(cajaDe(puntos, 0, usuario), libre);
  const sinLejanos = puntos.length < 10 ? null : acotado(encuadreDe(cajaDe(puntos, 0.1, usuario), libre));
  const elegido =
    sinLejanos && todos.zoom < Math.max(minimo, sinLejanos.zoom - 0.5) ? sinLejanos : acotado(todos);
  return libre && elegido.zoom > todos.zoom ? centrarEnGrupos(elegido, puntos, usuario, libre) : elegido;
}

function encuadreDe({ centro, anchoRad, altoRad }: ReturnType<typeof cajaDe>, libre?: AreaLibre | null): Encuadre {
  if (anchoRad < 1e-6 && altoRad < 1e-6) return { centro, zoom: ZOOM_MAXIMO };
  // A zoom z el mundo de Leaflet mide 256·2^z px y 2π radianes; con un margen de ~15 % por lado.
  const enUnTelefonoChico = Math.min(
    anchoRad > 0 ? Math.log2((ANCHO_PX * 0.7 * 2 * Math.PI) / (256 * anchoRad)) : Infinity,
    altoRad > 0 ? Math.log2((ALTO_PX * 0.7 * 2 * Math.PI) / (256 * altoRad)) : Infinity,
  );
  const cabeEn = libre ? Math.min(cabe(libre.ancho, anchoRad), cabe(libre.alto, altoRad)) : enUnTelefonoChico;
  return { centro, zoom: Math.floor(cabeEn * 2) / 2 };
}

/** Hasta dónde puede alejarse «Ver todos»: un aviso en la otra punta del país también tiene que entrar. */
const ZOOM_MINIMO_TODOS = 4;

/** «Ver todos»: ningún aviso se queda fuera, ni siquiera el más lejano. `null` si no hay avisos. */
export function encuadreDeTodos(
  avisos: readonly { coordenada: Coordenada }[],
  libre: AreaLibre,
): Encuadre | null {
  if (avisos.length === 0) return null;
  const { centro, anchoRad, altoRad } = cajaDe(avisos.map((a) => a.coordenada), 0, null);
  const zoom = Math.floor(Math.min(cabe(libre.ancho, anchoRad), cabe(libre.alto, altoRad)) * 10) / 10;
  return { centro, zoom: Math.min(ZOOM_MAXIMO, Math.max(ZOOM_MINIMO_TODOS, zoom)) };
}

/** Desde este margen la ubicación ya no dice en qué cuadra está la persona: en una PC viene del wifi (V2-097). */
export const MARGEN_AMPLIO_M = 500;
const ZOOM_PERSONA = 15;

/** Acercamiento al ir a la persona: cerca, salvo que el margen sea amplio; entonces cabe entero su círculo. */
export function zoomParaMargen(margenM: number | null, lat: number, ladoLibrePx: number): number {
  if (margenM === null || margenM <= MARGEN_AMPLIO_M) return ZOOM_PERSONA;
  // MapLibre usa teselas de 512 px: a zoom z, un píxel mide esto partido entre 2^z. Queda un 10 % de aire.
  const metrosPorPx = (2 * Math.PI * 6_378_137 * Math.cos(aRad(lat))) / 512;
  const zoom = Math.log2((metrosPorPx * Math.max(120, ladoLibrePx) * 0.9) / (2 * margenM));
  return Math.min(ZOOM_PERSONA, Math.max(ZOOM_MINIMO, Math.floor(zoom * 10) / 10));
}
