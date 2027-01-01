"use client";

import type * as MapLibreGL from "maplibre-gl";
import { AnimatePresence } from "motion/react";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { PuntoElegido, PuntoSenalado } from "@/components/movimiento/PuntoElegido";
import { useEstilo } from "@/components/proveedores/EstiloProvider";
import { obtenerCategoria } from "@/lib/categorias";
import { coloresDeCategoria } from "@/lib/estilos/fijos";
import { hayFamiliarAbajo, sinAvisosALaVista } from "@/lib/mapa/a-la-vista";
import { HOJA, trazarTrayecto, yaSeVe } from "@/lib/mapa/camara";
import {
  avisosAGeoJSON,
  circulosAGeoJSON,
  type CirculoEnMapa,
  type FeaturePunto,
  type PropiedadesAviso,
} from "@/lib/mapa/geojson";
import { BORDE_RADIO, htmlDeContacto } from "@/lib/mapa/contacto";
import { altoDeCreditos } from "@/lib/mapa/creditos";
import { opacidadConElegido, RADIO_APROXIMADO_M } from "@/lib/mapa/elegido";
import { ORIGEN_MAPA, urlEstiloMapa } from "@/lib/mapa/estilo";
import { margenDeNombres } from "@/lib/mapa/nombres";
import { paletaMapa } from "@/lib/mapa/paleta";
import type { Opacidad } from "@/lib/mapa/relevo";
import { svgDeUbicacion } from "@/lib/mapa/ubicacion";
import { DURACION } from "@/lib/movimiento";
import type { Coordenada } from "@/lib/tipos";
import { coordenadaDeDistrito, listaDistritos } from "@/lib/zonas";
import { nombreEnElMapa } from "@/lib/margen-ubicacion";
import { Creditos, useCreditos, type DatosDeCreditos } from "./Creditos";
import type { ContactoEnMapa, PropsMapa } from "./tipos";
import { CapaAgrupada, CapaDistritos, ControlesMapa, Mapa, useMapa } from "./mapcn/mapa";
import { useEscritorio, useMediaAltura } from "./useEscritorio";

/**
 * Mapa con MapLibre GL y un mapa base de OpenFreeMap (ADR-119). Mismo contrato que
 * `MapaLeaflet`: la pantalla elige cuál usar según el navegador (WebGL2) y si el mapa base
 * responde.
 *
 * Este módulo solo se carga al entrar a la pantalla del mapa (import dinámico en
 * MapaReportes): MapLibre pesa unos 270 KB comprimidos y no debe viajar con la portada.
 */

const CAPA_CIRCULOS = "circulos";
const FUENTE_CIRCULOS = "circulos-fuente";

/** Los de MapLibre, dentro de la pieza que comparten los dos mapas. */
function CreditosMapLibre({ filtros, familiares, onAlto }: DatosDeCreditos) {
  const { mapa, lib, listo } = useMapa();
  const poner = useCallback(
    (hueco: HTMLElement) => {
      const control = new lib!.AttributionControl({ compact: false });
      hueco.append(control.onAdd(mapa!));
      return () => control.onRemove();
    },
    [lib, mapa],
  );
  if (!mapa || !lib) return null;
  return (
    <Creditos
      contenedor={mapa.getContainer()}
      activo={listo}
      filtros={filtros}
      familiares={familiares}
      poner={poner}
      onAlto={onAlto}
      className="z-10"
    />
  );
}

/** Lo que se espera, con el mapa quieto, para cambiar su margen: antes cortaría un doble toque. */
const ESPERA_MARGEN_MS = 400;

/**
 * Lo que tapan los filtros y los créditos no cuenta como mapa: el centro, el acercamiento con +/− y cada vuelo
 * caen en la parte libre (ADR-145). Se mide, porque cambia con la letra y con el teléfono acostado.
 * Al plegar o abrir los créditos (`creditos`) el dibujo no se corre: solo cambia dónde está el centro.
 */
function MargenLibre({ filtros, creditos }: { filtros: PropsMapa["filtros"]; creditos: number }) {
  const { mapa, listo } = useMapa();
  /** El mapa ya se vio: desde ahí, el margen de abajo no corre el dibujo. Detrás de los Términos todavía no. */
  const visto = useRef(false);
  // Antes que `Seguir`, que ya centra con este margen.
  useLayoutEffect(() => {
    if (!mapa) return;
    const medir = () => {
      if (mapa.getContainer().clientWidth === 0) return;
      const top = filtros.current?.offsetHeight ?? 0;
      const previo = mapa.getPadding();
      // Con el mapa ya a la vista, el de abajo lo cambia el otro efecto.
      const bottom = visto.current ? (previo.bottom ?? 0) : altoDeCreditos(mapa.getContainer());
      visto.current = listo;
      if (previo.top === top && previo.bottom === bottom) return;
      mapa.setPadding({ top, bottom, left: 0, right: 0 });
    };
    medir();
    const observador = new ResizeObserver(medir);
    if (filtros.current) observador.observe(filtros.current);
    return () => observador.disconnect();
  }, [mapa, filtros, listo, creditos]);

  // Cambiar el margen detiene lo que el mapa esté haciendo: se espera a que la persona suelte y a que se quede quieto.
  useEffect(() => {
    if (!mapa || !listo) return;
    const caja = mapa.getContainer();
    let dedos = 0;
    let espera: ReturnType<typeof setTimeout> | undefined;
    const aplicar = () => {
      const { top = 0, bottom = 0 } = mapa.getPadding();
      // Detrás de los Términos mide 0×0: su centro saldría de otro sitio. Al aparecer cambia de tamaño y se vuelve a pedir.
      if (caja.clientWidth === 0 || caja.clientHeight === 0) return;
      if (bottom === creditos || dedos > 0 || mapa.isMoving()) return;
      const centro: [number, number] = [caja.clientWidth / 2, (top + caja.clientHeight - creditos) / 2];
      mapa.jumpTo({ center: mapa.unproject(centro), padding: { top, bottom: creditos, left: 0, right: 0 } });
    };
    const pedir = () => {
      clearTimeout(espera);
      espera = setTimeout(aplicar, ESPERA_MARGEN_MS);
    };
    const baja = () => void (dedos += 1);
    const sube = () => {
      dedos = Math.max(0, dedos - 1);
      pedir();
    };
    pedir();
    mapa.on("moveend", pedir);
    caja.addEventListener("pointerdown", baja, true);
    window.addEventListener("pointerup", sube, true);
    window.addEventListener("pointercancel", sube, true);
    return () => {
      clearTimeout(espera);
      mapa.off("moveend", pedir);
      caja.removeEventListener("pointerdown", baja, true);
      window.removeEventListener("pointerup", sube, true);
      window.removeEventListener("pointercancel", sube, true);
    };
  }, [mapa, listo, creditos]);
  return null;
}

/** Lleva el mapa al destino cuando cambia, incluso si es el mismo punto (`intento`). */
function Seguir({
  lat,
  lng,
  zoom,
  clave,
  hoja,
  siSeVe,
}: {
  lat: number;
  lng: number;
  zoom: number;
  /** Cambia cuando la persona pide ir a un sitio (botón, aviso): ahí se ve el camino. Si no, se salta. */
  clave: string;
  /** Cuánto de la pantalla va a tapar la hoja de detalle: el punto queda encima, a la vista. */
  hoja: number;
  /** Con él, un destino que ya se ve bien no mueve el mapa: se avisa dónde se quedó. */
  siSeVe: PropsMapa["onMover"] | null;
}) {
  const { mapa } = useMapa();
  const clavePrevia = useRef(clave);
  const seQueda = useRef(siSeVe);
  seQueda.current = siSeVe;
  useEffect(() => {
    if (!mapa) return;
    // También en el primer paso: el mapa se crea con el encuadre que había al empezar a
    // descargar, y los avisos o la ubicación pueden haber llegado mientras tanto.
    // Un cambio por datos que llegan tarde (avisos, ubicación) se aplica sin animación, para que
    // el encuadre final no dependa de cuánto tardó cada cosa; en un pedido de la persona se ve el camino.
    const center: [number, number] = [lng, lat];
    if (clavePrevia.current === clave) {
      mapa.jumpTo({ center, zoom });
      return;
    }
    clavePrevia.current = clave;
    const { top = 0, bottom = 0 } = mapa.getPadding();
    const recuadro = mapa.getContainer().getBoundingClientRect();
    const margen = { arriba: top, abajo: bottom };
    const destino = mapa.project(center);
    // A medio vuelo no se decide: se sigue hasta el aviso nuevo.
    const quieto = !mapa.isMoving() && yaSeVe({ punto: destino, mapa: recuadro, margen, zoom: mapa.getZoom() });
    if (seQueda.current && quieto) {
      const c = mapa.getCenter();
      seQueda.current({ lat: c.lat, lng: c.lng }, mapa.getZoom());
      return;
    }
    const { modo, duration, offset } = trazarTrayecto({
      mapa: recuadro,
      margen,
      altoPantalla: window.innerHeight,
      destino,
      cambioDeZoom: zoom - mapa.getZoom(),
      hoja,
    });
    // Con movimiento reducido MapLibre convierte los dos en un salto.
    if (modo === "volar") mapa.flyTo({ center, zoom, duration, offset });
    else mapa.easeTo({ center, zoom, duration, offset });
  }, [mapa, clave, lat, lng, zoom, hoja]);
  return null;
}

/** Le dice a la pantalla qué quedó en la parte libre del mapa: para ofrecer «Ver todos» sin tapar a un familiar. */
function VigilaVista({
  avisos,
  contactos,
  onVista,
  onFamiliares,
}: {
  avisos: FeaturePunto<PropiedadesAviso>[];
  /** Dónde cae cada familiar: la «i» de los créditos no los tapa. */
  onFamiliares: (puntos: readonly { x: number; y: number }[]) => void;
} & Pick<PropsMapa, "contactos" | "onVista">) {
  const { mapa, listo } = useMapa();
  useEffect(() => {
    if (!mapa || !listo) return;
    const mirar = () => {
      const { top = 0, bottom = 0 } = mapa.getPadding();
      const { clientWidth: ancho, clientHeight: alto } = mapa.getContainer();
      const puntos = avisos.map((f) => mapa.project(f.geometry.coordinates));
      const familiares = (contactos ?? []).map((c) => mapa.project([c.coordenada.lng, c.coordenada.lat]));
      const caja = { ancho, alto, arriba: top, abajo: bottom };
      const remPx = parseFloat(getComputedStyle(document.documentElement).fontSize);
      onVista(sinAvisosALaVista(puntos, caja), hayFamiliarAbajo(familiares, caja, remPx));
      onFamiliares(familiares);
    };
    mirar();
    mapa.on("moveend", mirar);
    mapa.on("resize", mirar);
    return () => {
      mapa.off("moveend", mirar);
      mapa.off("resize", mirar);
    };
  }, [mapa, listo, avisos, contactos, onVista, onFamiliares]);
  return null;
}

/**
 * Radios de aviso de los contactos y precisión del GPS, como polígonos, y el centro de «Tu ubicación». Van debajo
 * de los avisos: un grupo en el mismo sitio tapa el punto y el anillo lo rodea.
 */
function CapaCirculos({ circulos, yo }: { circulos: CirculoEnMapa[]; yo: Coordenada | null }) {
  const { mapa, listo } = useMapa();
  const { estilo } = useEstilo();
  const datos = useMemo<GeoJSON.FeatureCollection>(() => {
    const centro: GeoJSON.Feature[] = yo
      ? [{ type: "Feature", properties: {}, geometry: { type: "Point", coordinates: [yo.lng, yo.lat] } }]
      : [];
    return { type: "FeatureCollection", features: [...circulosAGeoJSON(circulos).features, ...centro] };
  }, [circulos, yo]);
  const colores = estilo.colores;
  const inicial = useRef({ datos, colores });
  inicial.current = { datos, colores };

  useEffect(() => {
    if (!mapa || !listo) return;
    const { datos: d, colores: c } = inicial.current;
    mapa.addSource(FUENTE_CIRCULOS, { type: "geojson", data: d });
    mapa.addLayer({
      id: CAPA_CIRCULOS,
      type: "fill",
      source: FUENTE_CIRCULOS,
      paint: {
        "fill-color": ["match", ["get", "tipo"], "alerta", c.alerta, "precision", c.info, c.texto],
        "fill-opacity": 0.1,
      },
    });
    mapa.addLayer({
      id: `${CAPA_CIRCULOS}-borde`,
      type: "line",
      source: FUENTE_CIRCULOS,
      paint: {
        "line-color": ["match", ["get", "tipo"], "alerta", c.alerta, "precision", c.info, c.texto],
        "line-width": ["match", ["get", "tipo"], "alerta", BORDE_RADIO.alerta, BORDE_RADIO.contacto],
        "line-opacity": ["match", ["get", "tipo"], ["aviso", "margen"], 0, 0.6],
      },
    });
    // El lugar del aviso abierto y el margen de un familiar: a trazos, porque son aproximados.
    mapa.addLayer({
      id: `${CAPA_CIRCULOS}-aviso`,
      type: "line",
      source: FUENTE_CIRCULOS,
      filter: ["in", ["get", "tipo"], ["literal", ["aviso", "margen"]]],
      paint: { "line-color": c.texto, "line-width": 1.5, "line-dasharray": [3, 2], "line-opacity": 0.8 },
    });
    mapa.addLayer({
      id: `${CAPA_CIRCULOS}-yo`,
      type: "circle",
      source: FUENTE_CIRCULOS,
      filter: ["==", ["geometry-type"], "Point"],
      paint: { "circle-radius": 6, "circle-color": c.info, "circle-stroke-width": 2.5, "circle-stroke-color": c.fondo },
    });
    return () => {
      try {
        for (const capa of ["-yo", "-aviso", "-borde", ""]) {
          const id = `${CAPA_CIRCULOS}${capa}`;
          if (mapa.getLayer(id)) mapa.removeLayer(id);
        }
        if (mapa.getSource(FUENTE_CIRCULOS)) mapa.removeSource(FUENTE_CIRCULOS);
      } catch {
        // El mapa ya se está destruyendo.
      }
    };
  }, [mapa, listo]);

  useEffect(() => {
    if (!mapa || !listo) return;
    (mapa.getSource(FUENTE_CIRCULOS) as MapLibreGL.GeoJSONSource | undefined)?.setData(datos);
  }, [mapa, listo, datos]);

  return null;
}

/**
 * Algo dibujado con React encima del punto de un aviso. No va en la capa: cambiar ahí un solo tamaño rehace todos
 * los puntos y MapLibre no lo anima. Como marcador lo mueve Motion, sin volver a dibujar el mapa, y se ve aunque su punto
 * esté dentro de un grupo.
 */
function SobreElPunto({
  punto,
  children,
}: {
  punto: FeaturePunto<PropiedadesAviso>;
  children: ReactNode;
}) {
  const { mapa, lib } = useMapa();
  const [lng, lat] = punto.geometry.coordinates;
  // El toque pasa de largo: lo recibe el mapa.
  const [caja] = useState(() =>
    Object.assign(document.createElement("div"), { className: "pointer-events-none" }),
  );

  useEffect(() => {
    if (!mapa || !lib) return;
    const marcador = new lib.Marker({ element: caja }).setLngLat([lng, lat]).addTo(mapa);
    // Debajo de los contactos y de «Tu ubicación», que también son marcadores.
    mapa.getCanvas().after(caja);
    return () => void marcador.remove();
  }, [mapa, lib, caja, lng, lat]);

  return createPortal(children, caja);
}

function AvisoElegido({ punto, color }: { punto: FeaturePunto<PropiedadesAviso>; color: string }) {
  const { mapa } = useMapa();
  const [lng, lat] = punto.geometry.coordinates;
  // Si se eligió en la lista y el punto está fuera del mapa, el halo espera a que la cámara llegue.
  const [demora] = useState(() => {
    if (!mapa) return 0;
    const { x, y } = mapa.project([lng, lat]);
    const { clientWidth, clientHeight } = mapa.getContainer();
    return x > 0 && y > 0 && x < clientWidth && y < clientHeight ? 0 : DURACION.hoja;
  });

  return (
    <SobreElPunto punto={punto}>
      <PuntoElegido categoria={punto.properties.categoria} color={color} demora={demora} />
    </SobreElPunto>
  );
}

/** Marcadores HTML: pocos (contactos del círculo y la persona), así que se dejan como botones accesibles. */
function Marcadores({
  contactos,
  posicionUsuario,
}: {
  contactos: ContactoEnMapa[];
  posicionUsuario: { lat: number; lng: number } | null;
}) {
  const { mapa, lib } = useMapa();

  useEffect(() => {
    if (!mapa || !lib) return;
    const creados: MapLibreGL.Marker[] = [];
    for (const c of contactos) {
      // Área de toque de 44 px alrededor del disco de 28 px (V1-017).
      const area = document.createElement("div");
      area.className = "area-toque-contacto";
      area.innerHTML = htmlDeContacto(c.nombre, c.enRiesgo);
      area.title = c.nombre;
      // Quien tiene un aviso cerca queda por encima de los demás contactos.
      if (c.enRiesgo) area.style.zIndex = "1";
      area.setAttribute("role", "img");
      area.setAttribute("aria-label", nombreEnElMapa(c));
      creados.push(
        new lib.Marker({ element: area })
          .setLngLat([c.coordenada.lng, c.coordenada.lat])
          .addTo(mapa),
      );
    }
    if (posicionUsuario) {
      const el = document.createElement("div");
      el.className = "anillo-yo";
      el.innerHTML = svgDeUbicacion();
      el.setAttribute("role", "img");
      el.setAttribute("aria-label", "Tu ubicación");
      creados.push(
        new lib.Marker({ element: el })
          .setLngLat([posicionUsuario.lng, posicionUsuario.lat])
          .addTo(mapa),
      );
    }
    return () => creados.forEach((m) => m.remove());
  }, [mapa, lib, contactos, posicionUsuario]);

  return null;
}

export default function MapaMapLibre({
  reportes,
  centro,
  zoom,
  seleccionado,
  marcado,
  senalado,
  filtros,
  posicionUsuario,
  contactos,
  precisionUsuarioM,
  intento,
  onMover,
  onSeleccionar,
  onGrupo,
  onApuntar,
  onVista,
  onFallo,
  onListo,
}: PropsMapa) {
  const { estilo } = useEstilo();
  const escritorio = useEscritorio();
  const aMedias = useMediaAltura();
  const creditos = useCreditos();

  const datos = useMemo(
    () => avisosAGeoJSON(reportes, (id) => obtenerCategoria(id).nombre),
    [reportes],
  );
  const buscar = (id: string | null) =>
    id === null ? undefined : datos.features.find((f) => f.properties.id === id);
  const elegido = buscar(marcado);
  const apuntado = buscar(senalado);
  /** El círculo va en la coordenada guardada, no donde se reparte el punto para poder tocarlo. */
  const lugar = reportes.find((r) => r.id === marcado)?.coordenada;
  const opacidad = useMemo(
    () => opacidadConElegido(seleccionado, estilo.contraste) as Opacidad,
    [seleccionado, estilo.contraste],
  );

  const circulos = useMemo<CirculoEnMapa[]>(() => {
    const lista: CirculoEnMapa[] = (contactos ?? []).map((c) => ({
      centro: c.coordenada,
      // Uno u otro, nunca los dos: el radio de aviso se leería como el margen (V2-161).
      radioM: c.margenM ?? c.radioAvisoM,
      tipo: c.margenM !== null ? "margen" : c.enRiesgo ? "alerta" : "contacto",
    }));
    if (posicionUsuario && precisionUsuarioM && precisionUsuarioM > 30) {
      lista.push({ centro: posicionUsuario, radioM: precisionUsuarioM, tipo: "precision" });
    }
    if (lugar) lista.push({ centro: lugar, radioM: RADIO_APROXIMADO_M, tipo: "aviso" });
    return lista;
  }, [contactos, posicionUsuario, precisionUsuarioM, lugar]);

  const coloresCapa = useMemo(
    () => ({
      contorno: estilo.colores.fondo,
      grupo: estilo.colores.superficieAlta,
      textoGrupo: estilo.colores.texto,
      categorias: coloresDeCategoria({ esquema: estilo.esquema, contraste: estilo.contraste }),
    }),
    [estilo.colores, estilo.esquema, estilo.contraste],
  );

  const paleta = useMemo(() => paletaMapa(estilo), [estilo]);
  const distritos = useMemo<GeoJSON.FeatureCollection>(
    () => {
      const lista = listaDistritos().flatMap((nombre) => {
        const coordenada = coordenadaDeDistrito(nombre);
        return coordenada ? [{ nombre, coordenada }] : [];
      });
      const margen = margenDeNombres(lista);
      return {
        type: "FeatureCollection",
        features: lista.map(({ nombre, coordenada: c }, i) => ({
          type: "Feature",
          properties: { nombre, ...margen[i] },
          geometry: { type: "Point", coordinates: [c.lng, c.lat] },
        })),
      };
    },
    [],
  );

  return (
    <Mapa
      className="mapa-maplibre"
      estilo={urlEstiloMapa(estilo.mapaBase, ORIGEN_MAPA)}
      paleta={paleta}
      centro={centro}
      zoom={zoom}
      onFallo={onFallo}
      onListo={onListo}
      onMoverFin={onMover}
    >
      <MargenLibre filtros={filtros} creditos={creditos.alto} />
      <Seguir
        lat={centro.lat}
        lng={centro.lng}
        zoom={zoom}
        clave={`${intento}:${seleccionado ?? ""}`}
        hoja={seleccionado === null || escritorio ? 0 : aMedias ? HOJA.media : HOJA.entera}
        siSeVe={seleccionado !== null && escritorio ? onMover : null}
      />
      <VigilaVista avisos={datos.features} contactos={contactos} onVista={onVista} onFamiliares={creditos.onFamiliares} />
      <CapaDistritos distritos={distritos} texto={paleta.texto} halo={paleta.halo} />
      <CapaCirculos circulos={circulos} yo={posicionUsuario} />
      <CapaAgrupada
        datos={datos as unknown as GeoJSON.FeatureCollection<GeoJSON.Point>}
        colores={coloresCapa}
        onAvisoClick={onSeleccionar}
        onGrupoClick={onGrupo}
        onApuntar={onApuntar}
        opacidad={opacidad}
      />
      <AnimatePresence>
        {elegido ? (
          <AvisoElegido
            key={elegido.properties.id}
            punto={elegido}
            color={coloresCapa.categorias[elegido.properties.categoria]}
          />
        ) : null}
      </AnimatePresence>
      <AnimatePresence>
        {apuntado ? (
          <SobreElPunto key={apuntado.properties.id} punto={apuntado}>
            <PuntoSenalado
              categoria={apuntado.properties.categoria}
              color={coloresCapa.categorias[apuntado.properties.categoria]}
            />
          </SobreElPunto>
        ) : null}
      </AnimatePresence>
      <Marcadores contactos={contactos ?? []} posicionUsuario={posicionUsuario} />
      <ControlesMapa className="right-3" />
      <CreditosMapLibre filtros={filtros} familiares={creditos.familiares} onAlto={creditos.onAlto} />
    </Mapa>
  );
}
