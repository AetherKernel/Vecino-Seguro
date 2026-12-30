"use client";

/*
 * Adaptado de mapcn (https://github.com/AnmolSaini16/mapcn), licencia MIT,
 * Copyright (c) 2025 Anmoldeep Singh. El texto completo de la licencia está en
 * LICENSE-mapcn.txt, en esta misma carpeta.
 *
 * Qué se tomó y qué se cambió (ADR-119):
 *  - Se conserva la estructura: un componente `Mapa` que crea el mapa de MapLibre y lo
 *    comparte por contexto, `ControlesMapa` (zoom y brújula) y `CapaAgrupada` (avisos con
 *    agrupación).
 *  - Se quitó lo que la app no usa: rutas, arcos, GeoJSON genérico, puntos de relleno, globo,
 *    popups y el modo de tema automático.
 *  - El estilo base ya no es de CARTO sino un estilo de OpenFreeMap, que decide el estilo de la
 *    app (src/lib/estilos), no el sistema operativo.
 *  - El worker de MapLibre sale del propio origen, no de unpkg.com (la CSP no lo permitiría).
 *  - Los iconos de lucide se cambiaron por `Icono` y los textos están en español.
 *  - Los colores de las capas no son fijos: los fija la app según el esquema activo.
 */

import type * as MapLibreGL from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { MENOS_MOVIMIENTO, useMovimiento } from "@/components/movimiento/ProveedorMovimiento";
import { Icono } from "@/components/ui/Icono";
import { cargarMapLibre, type BibliotecaMapa } from "@/lib/mapa/biblioteca";
import { observarAtribucion } from "@/lib/mapa/atribucion-dom";
import { ARRIBA_DE_CONTROLES, CONTROLES_ABAJO, repartoDeControles, type RepartoDeControles } from "@/lib/mapa/controles";
import { pausarDobleToque } from "@/lib/mapa/doble-toque";
import { RADIO_GRUPO_PX } from "@/lib/mapa/encuadre";
import {
  imagenDeCategoria,
  imagenDeGrupo,
  LADO_MARCA,
  leerNombreDeGrupo,
  nombreDeGrupo,
  SUMAS_DE_GRUPO,
  type ImagenMarca,
} from "@/lib/mapa/marcas";
import { ANCHO_NOMBRE, corrimientos, LETRA_DISTRITOS } from "@/lib/mapa/nombres";
import { velocidadDeRueda, zoomDePagina } from "@/lib/mapa/rueda";
import { masCercano } from "@/lib/mapa/toque";
import type { PaletaMapa } from "@/lib/mapa/paleta";
import { estiloPrecargado, type EstiloResuelto } from "@/lib/mapa/precarga";
import { crearRelevo, JUEGOS, ponerOpacidad, SIN_AVISOS, type Opacidad } from "@/lib/mapa/relevo";
import {
  recolorearCapa,
  recolorearEstiloMapa,
  ZOOM_DISTRITOS_DEL_MAPA,
  type Json,
} from "@/lib/mapa/recolorear";
import { motivoDeFallo, vigilarMapa, type VigilanteMapa } from "@/lib/mapa/vigilante";
import { DURACION } from "@/lib/movimiento";
import type { IdCategoria } from "@/lib/tipos";

interface ContextoMapa {
  mapa: MapLibreGL.Map | null;
  lib: BibliotecaMapa | null;
  /** El mapa y su estilo están listos: ya se pueden añadir fuentes y capas. */
  listo: boolean;
}

const Contexto = createContext<ContextoMapa | null>(null);

export function useMapa(): ContextoMapa {
  const c = useContext(Contexto);
  if (!c) throw new Error("useMapa solo funciona dentro de <Mapa>");
  return c;
}

/** Un acercamiento pedido con +/−. `relevado`: otro toque lo cortó antes de llegar. */
interface Viaje {
  zoom: number;
  relevado: boolean;
}

/** Cuánto se espera al primer pintado antes de dar el mapa base por caído. */
const ESPERA_MAXIMA_MS = 15_000;

export interface PropsMapa {
  children?: ReactNode;
  className?: string;
  /** Dirección del estilo vectorial. Si cambia, se recarga el estilo y las capas se vuelven a añadir. */
  estilo: string;
  centro: { lat: number; lng: number };
  zoom: number;
  /** Colores del mapa base: sale del estilo de la app, no de OpenFreeMap (ADR-119). */
  paleta: PaletaMapa;
  /** Se llama una vez si el mapa base no se pudo cargar (sin WebGL2, red caída, estilo inaccesible). */
  onFallo?: (motivo: string) => void;
  /** Se llama cuando el mapa base ya dibujó (también si llega tarde, después de un fallo). */
  onListo?: () => void;
  /** Al terminar un movimiento del usuario o del programa. */
  onMoverFin?: (centro: { lat: number; lng: number }, zoom: number, porUsuario: boolean) => void;
}

export function Mapa({
  children,
  className = "",
  estilo,
  centro,
  zoom,
  paleta,
  onFallo,
  onListo,
  onMoverFin,
}: PropsMapa) {
  const contenedor = useRef<HTMLDivElement>(null);
  const [lib, setLib] = useState<BibliotecaMapa | null>(null);
  const [mapa, setMapa] = useState<MapLibreGL.Map | null>(null);
  const [cargado, setCargado] = useState(false);
  const [estiloListo, setEstiloListo] = useState(false);
  /** El mapa base no cargó: la capa de carga ya no habla ni los controles se ofrecen (V2-021). */
  const [fallido, setFallido] = useState(false);
  const inicial = useRef({ estilo, centro, zoom, paleta });
  const paletaActual = useRef(paleta);
  paletaActual.current = paleta;
  const estiloActual = useRef(estilo);
  const paletaAplicada = useRef(JSON.stringify(paleta));
  /** El estilo llegó ya recoloreado (lo normal). Si no, se recolorea al cargar, sin otra petición. */
  const estiloRecoloreado = useRef(true);
  const alFallo = useRef(onFallo);
  alFallo.current = onFallo;
  const alListo = useRef(onListo);
  alListo.current = onListo;
  const vigilante = useRef<VigilanteMapa | null>(null);
  const alMover = useRef(onMoverFin);
  alMover.current = onMoverFin;

  useEffect(() => {
    let cancelado = false;
    let instancia: MapLibreGL.Map | undefined;
    let temporizador: ReturnType<typeof setTimeout> | undefined;
    let dejarDeTraducir: (() => void) | undefined;
    const v = vigilarMapa({
      fallo: (motivo) => {
        if (cancelado) return;
        setFallido(true);
        alFallo.current?.(motivo);
      },
      listo: () => {
        if (cancelado) return;
        setFallido(false);
        alListo.current?.();
      },
    });
    vigilante.current = v;
    const fallar = (motivo: string) => v.error(motivo, false);

    // La biblioteca y el estilo se piden a la vez (el estilo suele estar ya precalentado).
    Promise.all([cargarMapLibre(), estiloPrecargado(inicial.current.estilo)])
      .then(([biblioteca, e]) => {
        if (cancelado || !contenedor.current) return;
        const { centro: c, zoom: z } = inicial.current;
        estiloRecoloreado.current = typeof e !== "string";
        const m = new biblioteca.Map({
          container: contenedor.current,
          style: pintar(e, inicial.current.paleta),
          center: [c.lng, c.lat],
          zoom: z,
          renderWorldCopies: false,
          // MapLibre funde nombres y grupos aunque la persona haya pedido menos movimiento: ahí, de golpe.
          fadeDuration: window.matchMedia(MENOS_MOVIMIENTO).matches ? 0 : 300,
          // Sin mapa con inclinación ni rotación por gesto de dos dedos: la brújula es opcional.
          pitchWithRotate: false,
          dragRotate: false,
          touchPitch: false,
          // La atribución (OpenMapTiles y OpenStreetMap) es obligatoria: siempre visible,
          // nunca plegada tras un icono.
          attributionControl: { compact: false },
          // Los textos del mapa para lector de pantalla y tooltips, en español (V2-013).
          locale: {
            "AttributionControl.ToggleAttribution": "Mostrar u ocultar la atribución del mapa",
            "AttributionControl.MapFeedback": "Enviar comentarios sobre el mapa",
            "Map.Title": "Mapa de avisos",
            "Marker.Title": "Marcador",
            "NavigationControl.ResetBearing": "Volver el mapa al norte",
            "NavigationControl.ZoomIn": "Acercar el mapa",
            "NavigationControl.ZoomOut": "Alejar el mapa",
            "LogoControl.Title": "Logotipo de MapLibre",
            "Popup.Close": "Cerrar",
          },
        });
        instancia = m;
        // En captura: antes de que MapLibre lea el mismo evento.
        m.getContainer().addEventListener(
          "wheel",
          (ev) =>
            m.scrollZoom.setWheelZoomRate(velocidadDeRueda(ev, zoomDePagina(window.outerWidth, window.innerWidth))),
          { capture: true, passive: true },
        );
        // Si la precarga falló, MapLibre pide el TileJSON por su cuenta y la atribución llega en inglés.
        dejarDeTraducir = observarAtribucion(contenedor.current);
        temporizador = setTimeout(v.tiempoAgotado, ESPERA_MAXIMA_MS);
        m.on("load", () => {
          clearTimeout(temporizador);
          setCargado(true);
          v.dibujado();
        });
        m.on("style.load", () => {
          if (!estiloRecoloreado.current) recolorearEnVivo(m, paletaActual.current);
          setEstiloListo(true);
          v.estiloListo(true);
        });
        m.on("error", (ev) => {
          const deTesela = (ev as { tile?: unknown }).tile !== undefined;
          v.error(String(ev.error?.message ?? "estilo"), deTesela);
        });
        m.on("sourcedata", (ev) => {
          // Solo las teselas del mapa base: las capas de la app (GeoJSON) no vienen de la red.
          const { tile, source } = ev as { tile?: { state?: string }; source?: { type?: string } };
          if (tile?.state === "loaded" && source?.type !== "geojson") v.teselaCargada();
        });
        m.on("moveend", (ev) => {
          // Gesto sobre el mapa (originalEvent) o botones de zoom (porUsuario): lo mueve la persona.
          const datos = ev as { originalEvent?: unknown; porUsuario?: boolean; viaje?: Viaje };
          // Otro toque en +/− lo cortó a mitad de camino: guardar ese encuadre devolvería el mapa ahí (V2-101).
          if (datos.viaje?.relevado) return;
          const cc = m.getCenter();
          const porUsuario = datos.originalEvent !== undefined || datos.porUsuario === true;
          alMover.current?.({ lat: cc.lat, lng: cc.lng }, m.getZoom(), porUsuario);
        });
        // Un contenedor que cambia de tamaño (barra del navegador, rotar el teléfono) se
        // reajusta solo: MapLibre observa el contenedor.
        setLib(biblioteca);
        setMapa(m);
      })
      .catch((error: unknown) => fallar(motivoDeFallo(error)));

    return () => {
      cancelado = true;
      clearTimeout(temporizador);
      dejarDeTraducir?.();
      instancia?.remove();
      setCargado(false);
      setEstiloListo(false);
      setMapa(null);
    };
  }, []);

  // Cambio de estilo base: se recarga y las capas hijas se quitan y se vuelven a añadir.
  const clavePaleta = JSON.stringify(paleta);
  useEffect(() => {
    if (!mapa) return;
    if (estiloActual.current === estilo && paletaAplicada.current === clavePaleta) return;
    estiloActual.current = estilo;
    paletaAplicada.current = clavePaleta;
    setEstiloListo(false);
    vigilante.current?.estiloListo(false);
    void estiloPrecargado(estilo).then((e) => {
      if (estiloActual.current !== estilo || paletaAplicada.current !== clavePaleta) return;
      estiloRecoloreado.current = typeof e !== "string";
      mapa.setStyle(pintar(e, paletaActual.current), { diff: false });
    });
  }, [mapa, estilo, clavePaleta]);

  const valor = useMemo<ContextoMapa>(
    () => ({ mapa, lib, listo: cargado && estiloListo }),
    [mapa, lib, cargado, estiloListo],
  );

  return (
    <Contexto.Provider value={valor}>
      <div ref={contenedor} className={`relative h-full w-full ${className}`}>
        {/* Mientras no hay mapa dibujado, los controles no se enfocan ni se tocan (V2-021). */}
        <div className="contents" inert={!(cargado && estiloListo) || undefined}>
          {mapa ? children : null}
        </div>
        {/* Hasta el primer dibujo el recuadro no queda en negro sin decir nada (V2-003); si falló, solo el fondo. */}
        {!(cargado && estiloListo) ? (
          <div
            role={fallido ? undefined : "status"}
            aria-hidden={fallido || undefined}
            className="pointer-events-none absolute inset-0 z-10 grid place-items-center text-xs"
            style={{ background: paleta.fondo, color: paleta.texto }}
          >
            {fallido ? null : "Cargando mapa…"}
          </div>
        ) : null}
      </div>
    </Contexto.Provider>
  );
}

/** El estilo con la paleta de la app. Si solo hay una dirección (la precarga falló), se deja así y se recolorea al cargar. */
function pintar(e: EstiloResuelto, paleta: PaletaMapa): MapLibreGL.StyleSpecification | string {
  if (typeof e === "string") return e;
  return recolorearEstiloMapa(e, paleta) as unknown as MapLibreGL.StyleSpecification;
}

/** Recolorea un estilo que MapLibre ya cargó desde su dirección: mismas reglas, capa por capa. */
function recolorearEnVivo(m: MapLibreGL.Map, paleta: PaletaMapa) {
  try {
    for (const capa of m.getStyle().layers ?? []) {
      const nueva = recolorearCapa(capa as unknown as Json, paleta);
      const paint = (nueva.paint ?? {}) as Record<string, unknown>;
      for (const [clave, valor] of Object.entries(paint)) {
        m.setPaintProperty(capa.id, clave as "background-color", valor as string);
      }
      const layout = (nueva.layout ?? {}) as Record<string, unknown>;
      if (layout.visibility === "none") m.setLayoutProperty(capa.id, "visibility", "none");
    }
  } catch {
    // Un nombre de capa inesperado no debe tumbar el mapa.
  }
}

// --- Controles ----------------------------------------------------------------------------

/** El anillo de foco va por dentro: el recuadro que los agrupa recorta lo que sobresale (V2-081). */
function BotonControl({
  onClick,
  etiqueta,
  children,
}: {
  onClick: () => void;
  etiqueta: string;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={etiqueta}
      className="toque grid place-items-center text-texto transition active:bg-superficie-alta focus-visible:-outline-offset-2!"
    >
      {children}
    </button>
  );
}

function Brujula({ onClick }: { onClick: () => void }) {
  const { mapa } = useMapa();
  const aguja = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (!mapa || !aguja.current) return;
    const el = aguja.current;
    const girar = () => {
      el.style.transform = `rotate(${-mapa.getBearing()}deg)`;
    };
    mapa.on("rotate", girar);
    girar();
    return () => void mapa.off("rotate", girar);
  }, [mapa]);

  return (
    <BotonControl onClick={onClick} etiqueta="Orientar el mapa al norte">
      <svg ref={aguja} viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
        <path d="M12 2.5 16 12H8z" fill="var(--color-alerta)" />
        <path d="M12 21.5 8 12h8z" fill="var(--color-tenue)" />
      </svg>
    </BotonControl>
  );
}

/** Si la persona giró el mapa: con el norte arriba la brújula no hace falta (ADR-167). */
function useGirado(mapa: MapLibreGL.Map | null): boolean {
  const [girado, setGirado] = useState(false);
  useEffect(() => {
    if (!mapa) return;
    const mirar = () => setGirado(Math.abs(mapa.getBearing()) > 0.5);
    mirar();
    mapa.on("rotate", mirar);
    return () => void mapa.off("rotate", mirar);
  }, [mapa]);
  return girado;
}

/** Zoom y, con el mapa girado, brújula. «Mi ubicación» lo pone la pantalla, porque el permiso lo gestiona el proveedor de ubicación. */
export function ControlesMapa({ className = "" }: { className?: string }) {
  const { mapa } = useMapa();
  const [reparto, setReparto] = useState<RepartoDeControles>("columna");
  const girado = useGirado(mapa);
  /** El acercamiento al que va el botón: tocarlo otra vez a mitad de camino suma desde ahí, no desde donde va (V2-101). */
  const meta = useRef<Viaje | null>(null);
  const acercar = (niveles: 1 | -1) => {
    if (!mapa) return;
    const desde = meta.current?.zoom ?? mapa.getZoom();
    const zoom = Math.min(Math.max(desde + niveles, mapa.getMinZoom()), mapa.getMaxZoom());
    if (meta.current) meta.current.relevado = true;
    const viaje: Viaje = { zoom, relevado: false };
    meta.current = viaje;
    mapa.zoomTo(zoom, { duration: 250 }, { porUsuario: true, viaje });
  };
  useEffect(() => {
    if (!mapa) return;
    const llego = (ev: object) => {
      if ("viaje" in ev && ev.viaje === meta.current) meta.current = null;
    };
    mapa.on("moveend", llego);
    return () => void mapa.off("moveend", llego);
  }, [mapa]);

  // Con un mapa bajo (teléfono acostado o letra al 200 %) la columna choca con «Mostrar mi
  // ubicación»: los controles pasan a una fila justo encima de ese botón, anclada abajo como
  // él, así que no se pisan sea cual sea el tamaño de la letra (V2-022).
  useEffect(() => {
    if (!mapa) return;
    const contenedor = mapa.getContainer();
    const medir = () => {
      const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize);
      setReparto(repartoDeControles(contenedor.clientHeight, rem, contenedor.clientWidth));
    };
    medir();
    const observador = new ResizeObserver(medir);
    observador.observe(contenedor);
    // Cambiar el tamaño de letra del navegador con el mapa ya abierto no dispara `resize` y no
    // siempre cambia el alto del mapa: una sonda de 1 rem de ancho, fuera de la vista, sí cambia
    // de tamaño y vuelve a medir.
    const sonda = document.createElement("div");
    sonda.setAttribute("aria-hidden", "true");
    sonda.style.cssText =
      "position:fixed;left:-9999px;top:0;width:1rem;height:0;visibility:hidden;pointer-events:none";
    document.body.appendChild(sonda);
    observador.observe(sonda);
    window.addEventListener("resize", medir);
    return () => {
      observador.disconnect();
      sonda.remove();
      window.removeEventListener("resize", medir);
    };
  }, [mapa]);

  if (!mapa) return null;
  const repartidos = reparto === "repartidos";
  return (
    <div
      className={
        repartidos ? "contents" : `absolute z-10 flex gap-2 ${reparto === "columna" ? "flex-col" : "flex-row"} ${className}`
      }
      // Misma base que el botón de ubicación (bottom-9, 44 px): encima, con un hueco de 0,5 rem.
      style={
        reparto === "fila"
          ? { bottom: "calc(2.25rem + 44px + 0.5rem)" }
          : reparto === "abajo"
            ? CONTROLES_ABAJO
            : { top: ARRIBA_DE_CONTROLES }
      }
    >
      <div
        className={`flex divide-borde overflow-hidden rounded-xl border border-tenue bg-superficie shadow-lg backdrop-blur ${
          reparto === "columna" ? "flex-col divide-y" : "flex-row divide-x"
        } ${
          repartidos
            ? // El renglón de la fecha: el margen de la capa de filtros, un chip y 0,5 rem.
              `absolute z-10 top-[calc(1.25rem+max(44px,1rem+18px))] ${className}`
            : ""
        }`}
      >
        <BotonControl
          onClick={() => acercar(1)}
          etiqueta="Acercar el mapa"
        >
          <Icono nombre="mas" className="h-5 w-5" />
        </BotonControl>
        <BotonControl
          onClick={() => acercar(-1)}
          etiqueta="Alejar el mapa"
        >
          <Icono nombre="menos" className="h-5 w-5" />
        </BotonControl>
      </div>
      {girado ? (
        <div
          className={`overflow-hidden rounded-xl border border-tenue bg-superficie shadow-lg backdrop-blur ${
            repartidos
              ? `absolute bottom-[calc(2.25rem+44px+8px)] z-10 ${className}`
              : // En fila va delante: los controles crecen hacia la izquierda y el zoom no se corre bajo el dedo.
                reparto === "columna"
                ? ""
                : "order-first"
          }`}
        >
          <Brujula
            onClick={() => {
              // El botón se va al llegar al norte: el foco pasa al mapa.
              mapa.getCanvas().focus({ preventScroll: true });
              mapa.resetNorthPitch({ duration: 250 }, { porUsuario: true });
            }}
          />
        </div>
      ) : null}
    </div>
  );
}

// --- Capa de avisos con agrupación ---------------------------------------------------------

export interface PropsCapaAgrupada {
  /** FeatureCollection de puntos; cada uno lleva `id` y `categoria` en sus propiedades. */
  datos: GeoJSON.FeatureCollection<GeoJSON.Point>;
  /** Colores del estilo activo para el contorno y los grupos, y el fijo de cada categoría. */
  colores: {
    contorno: string;
    grupo: string;
    textoGrupo: string;
    categorias: Record<IdCategoria, string>;
  };
  onAvisoClick: (id: string) => void;
  /** Los avisos del grupo que se tocó. Con `true`, quien lo usa ya los muestra y el mapa no se mueve. */
  onGrupoClick: (ids: string[]) => boolean;
  /** El aviso bajo el ratón; `null` al salir. */
  onApuntar: (id: string | null) => void;
  /** Menos que 1 cuando hay un aviso abierto: los demás se apagan. */
  opacidad?: Opacidad;
}

/** Lo que se puede tocar, en los dos juegos de capas (relevo.ts). */
const CAPAS_TOCABLES = JUEGOS.flatMap((juego) => [`${juego}-grupos`, `${juego}-puntos`]);
/** Margen de toque alrededor del punto: con él llega a 44 px. */
const MARGEN_TOQUE = (44 - LADO_MARCA) / 2;

const imagenDe = (categoria: string) => `aviso-${categoria}`;

const densidadDeImagen = () => Math.min(3, Math.max(2, Math.ceil(window.devicePixelRatio)));

/** Pone una imagen en el mapa, o la cambia si ya estaba (otro estilo de la app). */
function ponerImagen(mapa: MapLibreGL.Map, nombre: string, imagen: ImagenMarca, densidad: number) {
  // Cambia de tamaño si la ventana pasó a otra pantalla: se quita y se vuelve a poner.
  if (mapa.hasImage(nombre)) mapa.removeImage(nombre);
  mapa.addImage(nombre, imagen, { pixelRatio: densidad });
}

/** La del grupo `nombre`, con su aro. Los nombres que no son de un grupo no se tocan. */
function ponerImagenDeGrupo(mapa: MapLibreGL.Map, nombre: string, colores: PropsCapaAgrupada["colores"]) {
  const grupo = leerNombreDeGrupo(nombre);
  if (!grupo) return;
  const densidad = densidadDeImagen();
  const { grupo: disco, contorno, textoGrupo: texto, categorias } = colores;
  ponerImagen(mapa, nombre, imagenDeGrupo(grupo, { disco, contorno, texto, categorias }, densidad), densidad);
}

/** La imagen de cada categoría, y otra vez las de los grupos que ya se pidieron. */
function ponerImagenes(mapa: MapLibreGL.Map, colores: PropsCapaAgrupada["colores"]) {
  const densidad = densidadDeImagen();
  for (const [id, color] of Object.entries(colores.categorias) as [IdCategoria, string][]) {
    ponerImagen(mapa, imagenDe(id), imagenDeCategoria(id, color, colores.contorno, densidad), densidad);
  }
  for (const nombre of mapa.listImages()) ponerImagenDeGrupo(mapa, nombre, colores);
}

/**
 * Los avisos como una fuente GeoJSON con agrupación. Hasta el zoom 16 los avisos que están
 * muy juntos se agrupan en un círculo con su cantidad; al tocarlo, el mapa se acerca.
 * Los puntos sueltos llevan el color y el icono de su categoría en una sola imagen (ADR-128):
 * con el icono en otra capa, el de un punto tapado saldría encima del que lo tapa.
 * Todo está dos veces para poder fundir un filtro con el siguiente (relevo.ts).
 */
export function CapaAgrupada({
  datos,
  colores,
  onAvisoClick,
  onGrupoClick,
  onApuntar,
  opacidad = 1,
}: PropsCapaAgrupada) {
  const { mapa, listo } = useMapa();
  const conMovimiento = useMovimiento();
  const alClick = useRef(onAvisoClick);
  alClick.current = onAvisoClick;
  const alGrupo = useRef(onGrupoClick);
  alGrupo.current = onGrupoClick;
  const alApuntar = useRef(onApuntar);
  alApuntar.current = onApuntar;
  const inicial = useRef({ datos, colores });
  inicial.current = { datos, colores };
  /** Con qué colores se hicieron las imágenes de los puntos. */
  const coloresPuestos = useRef(colores);
  const relevo = useRef<ReturnType<typeof crearRelevo> | null>(null);

  // Fuentes y capas: al estar el estilo listo (y de nuevo tras cada cambio de estilo base).
  useEffect(() => {
    if (!mapa || !listo) return;
    const { datos: d, colores: c } = inicial.current;
    ponerImagenes(mapa, c);
    coloresPuestos.current = c;
    // Las de los grupos se dibujan cuando MapLibre las pide: depende de qué haya en cada uno.
    mapa.setMissingStyleImageResolver((nombre) => ponerImagenDeGrupo(mapa, nombre, coloresPuestos.current));
    for (const juego of JUEGOS) {
      const aLaVista = juego === JUEGOS[0];
      mapa.addSource(juego, {
        type: "geojson",
        data: aLaVista ? d : SIN_AVISOS,
        cluster: true,
        // En la misma esquina quedan a 33 px en el zoom 16: antes de eso se ven como una mancha (ADR-145).
        clusterMaxZoom: 16,
        // Los discos miden de 46 a 60 px: con menos radio se encimaban.
        clusterRadius: RADIO_GRUPO_PX,
        clusterProperties: SUMAS_DE_GRUPO,
      });
      mapa.addLayer({
        id: `${juego}-grupos`,
        type: "symbol",
        source: juego,
        filter: ["has", "point_count"],
        layout: {
          // El disco es una imagen, no un círculo: así MapLibre lo funde con su número cuando el grupo se
          // abre. Con dos capas el círculo desaparecía de golpe y el número se quedaba flotando.
          "icon-image": nombreDeGrupo() as MapLibreGL.ExpressionSpecification,
          "icon-allow-overlap": true,
          // Guarda su sitio: los nombres del mapa se apartan o se ocultan en vez de quedar debajo (ADR-161).
          "icon-ignore-placement": false,
          "text-field": ["get", "point_count_abbreviated"],
          "text-font": ["Noto Sans Bold"],
          "text-size": 13,
          // Arriba del centro: debajo van los iconos de lo que hay dentro.
          "text-offset": [0, -0.3],
          "text-allow-overlap": true,
        },
        paint: { "text-color": c.textoGrupo },
      });
      mapa.addLayer({
        id: `${juego}-puntos`,
        type: "symbol",
        source: juego,
        filter: ["!", ["has", "point_count"]],
        layout: {
          "icon-image": ["concat", imagenDe(""), ["get", "categoria"]],
          // Un aviso nunca se esconde por chocar con otro ni con un nombre de calle. De lejos también guarda su sitio;
          // de cerca son muchos y borrarían los nombres de las calles.
          "icon-allow-overlap": true,
          "icon-ignore-placement": ["step", ["zoom"], false, ZOOM_DISTRITOS_DEL_MAPA, true],
        },
      });
      if (!aLaVista) ponerOpacidad(mapa, juego, 0, { duration: 0, delay: 0 });
    }
    const r = crearRelevo(mapa, d);
    relevo.current = r;

    const dobleToque = pausarDobleToque(mapa, mapa.getContainer());
    // Un solo escucha para todo el mapa: atado a la capa de puntos, MapLibre solo avisa si se
    // toca el círculo dibujado, y el margen de toque no servía de nada.
    const alTocar = (e: MapLibreGL.MapMouseEvent) => {
      const grupo = mapa.queryRenderedFeatures(e.point, { layers: [`${r.visto()}-grupos`] })[0];
      if (grupo) abrirGrupo(grupo, e);
      else abrirPunto(e);
    };
    const abrirGrupo = (f: MapLibreGL.MapGeoJSONFeature, e: MapLibreGL.MapMouseEvent) => {
      const grupoId = f.properties?.cluster_id as number | undefined;
      if (grupoId === undefined) return;
      dobleToque.pausar(e.originalEvent);
      const fuente = mapa.getSource(f.source) as MapLibreGL.GeoJSONSource;
      const centro = (f.geometry as GeoJSON.Point).coordinates as [number, number];
      const cuantos = f.properties?.point_count as number;
      void Promise.all([
        fuente.getClusterExpansionZoom(grupoId),
        fuente.getClusterLeaves(grupoId, cuantos, 0),
      ]).then(([z, avisos]) => {
        if (alGrupo.current(avisos.map((a) => String(a.properties?.id)))) return;
        // Medio nivel más: el grupo se abre a mitad de camino y sus avisos se separan mientras el mapa se acerca.
        // `porUsuario`: sin esta marca, la siguiente lectura del GPS devolvía el mapa atrás.
        mapa.flyTo({ center: centro, zoom: z + 0.5, duration: 400 }, { porUsuario: true });
      });
    };
    const abrirPunto = (e: MapLibreGL.MapMouseEvent) => {
      const caja: [MapLibreGL.PointLike, MapLibreGL.PointLike] = [
        [e.point.x - MARGEN_TOQUE, e.point.y - MARGEN_TOQUE],
        [e.point.x + MARGEN_TOQUE, e.point.y + MARGEN_TOQUE],
      ];
      const f = masCercano(
        e.point,
        mapa.queryRenderedFeatures(caja, { layers: [`${r.visto()}-puntos`] }),
        (p) => mapa.project((p.geometry as GeoJSON.Point).coordinates as [number, number]),
      );
      const avisoId = f?.properties?.id as string | undefined;
      if (!avisoId) return;
      dobleToque.pausar(e.originalEvent);
      alClick.current(avisoId);
    };
    const manito = () => void (mapa.getCanvas().style.cursor = "pointer");
    const flecha = () => void (mapa.getCanvas().style.cursor = "");
    const apuntar = (e: MapLibreGL.MapLayerMouseEvent) =>
      alApuntar.current((e.features?.[0]?.properties?.id as string | undefined) ?? null);
    const dejarDeApuntar = () => alApuntar.current(null);
    const puntos = JUEGOS.map((juego) => `${juego}-puntos`);
    mapa.on("mousemove", puntos, apuntar);
    mapa.on("mouseleave", puntos, dejarDeApuntar);
    mapa.on("click", alTocar);
    mapa.on("mouseenter", CAPAS_TOCABLES, manito);
    mapa.on("mouseleave", CAPAS_TOCABLES, flecha);

    return () => {
      r.soltar();
      dobleToque.soltar();
      mapa.setMissingStyleImageResolver(null);
      mapa.off("click", alTocar);
      mapa.off("mousemove", puntos, apuntar);
      mapa.off("mouseleave", puntos, dejarDeApuntar);
      mapa.off("mouseenter", CAPAS_TOCABLES, manito);
      mapa.off("mouseleave", CAPAS_TOCABLES, flecha);
      try {
        for (const juego of JUEGOS) {
          for (const capa of [`${juego}-puntos`, `${juego}-grupos`]) {
            if (mapa.getLayer(capa)) mapa.removeLayer(capa);
          }
          if (mapa.getSource(juego)) mapa.removeSource(juego);
        }
      } catch {
        // El mapa ya se está destruyendo.
      }
    };
  }, [mapa, listo]);

  // Datos nuevos (filtros): el juego oculto los carga y releva al que se ve.
  useEffect(() => {
    if (!mapa || !listo) return;
    void relevo.current?.cambiar(datos, conMovimiento ? DURACION.media * 1000 : 0);
  }, [mapa, listo, datos, conMovimiento]);

  useEffect(() => {
    if (!mapa || !listo) return;
    relevo.current?.atenuar(opacidad, conMovimiento ? DURACION.media * 1000 : 0);
  }, [mapa, listo, opacidad, conMovimiento]);

  // Otro estilo de la app con el mismo mapa base.
  useEffect(() => {
    if (!mapa || !listo || !mapa.getLayer(`${JUEGOS[0]}-puntos`)) return;
    if (coloresPuestos.current !== colores) {
      coloresPuestos.current = colores;
      ponerImagenes(mapa, colores);
    }
    for (const juego of JUEGOS) {
      mapa.setPaintProperty(`${juego}-grupos`, "text-color", colores.textoGrupo);
    }
  }, [mapa, listo, colores]);

  return null;
}

const FUENTE_DISTRITOS = "vs-distritos";
const CAPA_DISTRITOS = "vs-distritos-nombres";

/**
 * Nombres de los distritos de Lima y Callao para la vista general (ADR-119). Las teselas del
 * mapa base no traen distritos antes del zoom 11, así que de lejos el mapa solo mostraba
 * números de carretera. Esta capa sale de la lista local de la app (sin ninguna petición) y
 * se apaga donde el mapa base ya rotula los distritos.
 */
export function CapaDistritos({
  distritos,
  texto,
  halo,
}: {
  distritos: GeoJSON.FeatureCollection;
  texto: string;
  halo: string;
}) {
  const { mapa, listo } = useMapa();
  const inicial = useRef({ distritos, texto, halo });
  inicial.current = { distritos, texto, halo };

  useEffect(() => {
    if (!mapa || !listo) return;
    const { distritos: d, texto: t, halo: h } = inicial.current;
    const { desde, hasta } = LETRA_DISTRITOS;
    mapa.addSource(FUENTE_DISTRITOS, { type: "geojson", data: d });
    mapa.addLayer({
      id: CAPA_DISTRITOS,
      type: "symbol",
      source: FUENTE_DISTRITOS,
      minzoom: 8.5,
      maxzoom: ZOOM_DISTRITOS_DEL_MAPA,
      layout: {
        "text-field": ["get", "nombre"],
        "text-font": ["Noto Sans Bold"],
        "text-size": ["interpolate", ["linear"], ["zoom"], ...[desde, hasta].flatMap((l) => [l.zoom, l.px])],
        "text-padding": 4,
        "text-max-width": ANCHO_NOMBRE,
        "text-variable-anchor-offset": corrimientos(),
      },
      paint: { "text-color": t, "text-halo-color": h, "text-halo-width": 2 },
    });
    return () => {
      try {
        if (mapa.getLayer(CAPA_DISTRITOS)) mapa.removeLayer(CAPA_DISTRITOS);
        if (mapa.getSource(FUENTE_DISTRITOS)) mapa.removeSource(FUENTE_DISTRITOS);
      } catch {
        // El mapa ya se está destruyendo.
      }
    };
  }, [mapa, listo]);

  // Cambio de estilo de la app: solo los colores.
  useEffect(() => {
    if (!mapa || !listo || !mapa.getLayer(CAPA_DISTRITOS)) return;
    mapa.setPaintProperty(CAPA_DISTRITOS, "text-color", texto);
    mapa.setPaintProperty(CAPA_DISTRITOS, "text-halo-color", halo);
  }, [mapa, listo, texto, halo]);

  return null;
}
