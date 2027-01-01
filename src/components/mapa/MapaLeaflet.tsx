"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { AnimatePresence } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { createPortal } from "react-dom";
import {
  Circle,
  CircleMarker,
  MapContainer,
  Marker,
  TileLayer,
  Tooltip,
  useMap,
  useMapEvents,
  ZoomControl,
} from "react-leaflet";
import { MENOS_MOVIMIENTO } from "@/components/movimiento/ProveedorMovimiento";
import { useEstilo } from "@/components/proveedores/EstiloProvider";
import { PuntoElegido, PuntoSenalado } from "@/components/movimiento/PuntoElegido";
import { obtenerCategoria } from "@/lib/categorias";
import { posicionesParaMapa } from "@/lib/geo";
import { hayFamiliarAbajo, sinAvisosALaVista } from "@/lib/mapa/a-la-vista";
import { llegoAlDestino, puedeVolar, yaSeVe, ZOOM_SE_VE } from "@/lib/mapa/camara";
import { BORDE_RADIO, htmlDeContacto } from "@/lib/mapa/contacto";
import { repartoDelZoom } from "@/lib/mapa/controles";
import { opacidadDeLosDemas, RADIO_APROXIMADO_M } from "@/lib/mapa/elegido";
import { claveDeEsquina } from "@/lib/mapa/esquina";
import { svgDeCategoria } from "@/lib/mapa/marcas";
import { LADO_ANILLO, svgDeUbicacion } from "@/lib/mapa/ubicacion";
import type { Coordenada, IdCategoria, Reporte } from "@/lib/tipos";
import { nombreEnElMapa } from "@/lib/margen-ubicacion";
import { Creditos, useCreditos, type DatosDeCreditos } from "./Creditos";
import type { PropsMapa } from "./tipos";
import { useEscritorio } from "./useEscritorio";

/**
 * Mapa con Leaflet + OpenStreetMap (ADR-004): sin API key, para que la demo no
 * dependa de un token que puede faltar en Vercel el dia del pitch.
 *
 * Este modulo solo se carga en el navegador (import dinamico con ssr: false en
 * MapaReportes), por eso puede importar `leaflet` en el nivel superior.
 */

export type { ContactoEnMapa } from "./tipos";

/** Aviso: disco del color de su categoría con su icono, como en el mapa completo (ADR-128). */
function iconoReporte(categoria: IdCategoria): L.DivIcon {
  const { color } = obtenerCategoria(categoria);
  return L.divIcon({
    className: "marcador-reporte",
    html: `<span style="color:${color};background:${color}">${svgDeCategoria(categoria)}</span>`,
    // 44 px de area de toque (V2-004); el punto visible mide 24.
    iconSize: [44, 44],
    iconAnchor: [22, 22],
  });
}

const ICONO_USUARIO = L.divIcon({
  className: "",
  html: `<div class="anillo-yo" role="img" aria-label="Tu ubicación">${svgDeUbicacion()}</div>`,
  iconSize: [LADO_ANILLO, LADO_ANILLO],
  iconAnchor: [LADO_ANILLO / 2, LADO_ANILLO / 2],
});

/** Desde aquí los avisos de una misma esquina se ven y se tocan por separado: un nivel más que en el mapa completo. */
const ZOOM_SUELTOS = 18;

const mismaEsquina = (a: Reporte, b: Reporte) => claveDeEsquina(a.coordenada) === claveDeEsquina(b.coordenada);

/** Contacto del Círculo, con el mismo marcador que el mapa completo. */
function iconoContacto(nombre: string, enRiesgo: boolean): L.DivIcon {
  return L.divIcon({
    className: "",
    // Área de toque de 44 px alrededor del disco de 28 px (V1-017).
    html: `<div class="area-toque-contacto">${htmlDeContacto(nombre, enRiesgo)}</div>`,
    iconSize: [44, 44],
    iconAnchor: [22, 22],
  });
}

/**
 * Avisa a Leaflet cuando su contenedor cambia de tamano.
 *
 * Leaflet calcula el tamano del mapa UNA vez, al montarse, y no vuelve a mirarlo. Si el
 * contenedor cambia despues, sigue pintando teselas para el tamano viejo y aparece una
 * banda gris en el borde. Pasa mas de lo que parece:
 *
 *   - al rotar el telefono
 *   - al redimensionar la ventana en escritorio
 *   - y sobre todo al hacer scroll en un movil: la barra de direcciones se oculta, cambia
 *     el valor de dvh y con el la altura del contenedor, que es h-[46dvh]
 *
 * Medido antes de este arreglo: contenedor de 512 px con teselas cubriendo solo hasta 457.
 */
function AjustarTamano() {
  const map = useMap();

  useEffect(() => {
    const contenedor = map.getContainer();
    if (typeof ResizeObserver === "undefined") return;

    const observador = new ResizeObserver(() => {
      // Sin animacion: es una correccion, no un movimiento que el usuario deba ver.
      map.invalidateSize({ animate: false });
    });
    observador.observe(contenedor);

    return () => observador.disconnect();
  }, [map]);

  return null;
}

/** Pone el + y el − lado a lado cuando el mapa es tan bajo que, apilados, llegarían a los filtros. */
function ColocarZoom({ filtros }: Pick<PropsMapa, "filtros">) {
  const map = useMap();

  useEffect(() => {
    const contenedor = map.getContainer();
    if (typeof ResizeObserver === "undefined") return;

    const observador = new ResizeObserver(() => {
      if (contenedor.clientHeight === 0) return;
      const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize);
      const medida = { alto: contenedor.clientHeight, ancho: contenedor.clientWidth };
      contenedor.dataset.zoom = repartoDelZoom(medida, rem, filtros.current?.offsetHeight ?? 0);
    });
    observador.observe(contenedor);
    // Su alto cambia con el tamaño de la letra.
    if (filtros.current) observador.observe(filtros.current);

    return () => observador.disconnect();
  }, [map, filtros]);

  return null;
}

interface Destino {
  centro: [number, number];
  zoom: number;
}

/**
 * Avisa hacia arriba de donde dejo el usuario el mapa.
 *
 * Sin esto, arrastrar el mapa no se recuerda en ningun sitio: al cerrar la hoja de un
 * reporte o al cambiar de filtro, el encuadre volaba de vuelta al punto calculado y se
 * perdia lo que la persona estaba mirando.
 *
 * No hay bucle: un movimiento que pidio la pantalla (`destino`) no se guarda. Tampoco cuenta como
 * movido por la persona, asi que si los avisos llegan despues, el mapa todavia se encuadra.
 */
function Encuadre({ onMover, destino }: Pick<PropsMapa, "onMover"> & { destino: RefObject<Destino | null> }) {
  const map = useMapEvents({
    // Arrastrar solo lo hace la persona. `zoomend` también lo lanzan los vuelos: se mira si llegó a donde se lo mandó.
    dragend: () => {
      destino.current = null;
      const c = map.getCenter();
      onMover({ lat: c.lat, lng: c.lng }, map.getZoom(), true);
    },
    zoomend: () => {
      const meta = destino.current;
      destino.current = null;
      if (meta) {
        const lejosPx = map.latLngToContainerPoint(meta.centro).distanceTo(map.getSize().divideBy(2));
        if (llegoAlDestino(meta, { zoom: map.getZoom(), lejosPx })) return;
      }
      // Oculto, nadie lo movió: si se guardara, el encuadre ya no se ajustaría al aparecer.
      if (map.getSize().x === 0) return;
      const c = map.getCenter();
      onMover({ lat: c.lat, lng: c.lng }, map.getZoom(), true);
    },
  });
  return null;
}

/**
 * Sigue al reporte seleccionado sin recrear el mapa.
 *
 * `intento` permite forzar el vuelo aunque las coordenadas sean identicas: el boton de
 * "centrar en mi ubicacion" pasaba la misma referencia y a partir del segundo toque no
 * pasaba nada.
 */
function Seguir({
  lat,
  lng,
  zoom,
  intento,
  animar,
  seleccionado,
  filtros,
  creditos,
  siSeVe,
  destino,
}: {
  lat: number;
  lng: number;
  zoom: number;
  intento: number;
  animar: boolean;
  /** Cuánto tapan los créditos ahora. */
  creditos: RefObject<number>;
  /** Con él, un aviso que ya se ve bien no mueve el mapa: se avisa dónde se quedó. */
  siSeVe: PropsMapa["onMover"] | null;
  /** A dónde se mandó el mapa, para no confundir ese movimiento con uno de la persona. */
  destino: RefObject<Destino | null>;
} & Pick<PropsMapa, "seleccionado" | "filtros">) {
  const map = useMap();
  const previo = useRef<string | null>(null);
  const seQueda = useRef(siSeVe);
  seQueda.current = siSeVe;
  useEffect(() => {
    const otro = previo.current !== seleccionado;
    previo.current = seleccionado;
    if (otro && seQueda.current) {
      const { x: width, y: height } = map.getSize();
      const punto = map.latLngToContainerPoint([lat, lng]);
      const margen = { arriba: filtros.current?.offsetHeight ?? 0, abajo: creditos.current };
      if (yaSeVe({ punto, mapa: { width, height }, margen, zoom: map.getZoom(), zoomMinimo: ZOOM_SE_VE + 1 })) {
        const c = map.getCenter();
        seQueda.current({ lat: c.lat, lng: c.lng }, map.getZoom());
        return;
      }
    }
    destino.current = { centro: [lat, lng], zoom };
    map.flyTo([lat, lng], zoom, { duration: 0.6, animate: puedeVolar(map.getSize(), animar) });
  }, [animar, creditos, destino, filtros, intento, lat, lng, map, seleccionado, zoom]);
  return null;
}

/** Le dice a la pantalla qué quedó en la parte libre del mapa: para ofrecer «Ver todos» sin tapar a un familiar. */
function VigilaVista({
  posiciones,
  contactos,
  filtros,
  creditos,
  onVista,
  onFamiliares,
}: {
  posiciones: Coordenada[];
  /** Cuánto tapan los créditos ahora. */
  creditos: number;
  /** Dónde cae cada familiar: la «i» de los créditos no los tapa. */
  onFamiliares: (puntos: readonly { x: number; y: number }[]) => void;
} & Pick<PropsMapa, "contactos" | "filtros" | "onVista">) {
  const map = useMap();
  useEffect(() => {
    const mirar = () => {
      const { x: ancho, y: alto } = map.getSize();
      const puntos = posiciones.map((p) => map.latLngToContainerPoint([p.lat, p.lng]));
      const arriba = filtros.current?.offsetHeight ?? 0;
      const familiares = (contactos ?? []).map((c) => map.latLngToContainerPoint([c.coordenada.lat, c.coordenada.lng]));
      const caja = { ancho, alto, arriba, abajo: creditos };
      const remPx = parseFloat(getComputedStyle(document.documentElement).fontSize);
      onVista(sinAvisosALaVista(puntos, caja), hayFamiliarAbajo(familiares, caja, remPx));
      onFamiliares(familiares);
    };
    mirar();
    map.on("moveend resize", mirar);
    return () => void map.off("moveend resize", mirar);
  }, [map, posiciones, contactos, filtros, creditos, onVista, onFamiliares]);
  return null;
}

/** Los enlaces de los créditos se abren aparte: nadie pierde el mapa por tocarlos. */
const APARTE = 'target="_blank" rel="noopener noreferrer"';
const PREFIJO = String(L.Control.Attribution.prototype.options.prefix).replace("<a ", `<a ${APARTE} `);

/** Los de Leaflet, dentro de la pieza que comparten los dos mapas. */
function CreditosLeaflet({ filtros, familiares, onAlto }: DatosDeCreditos) {
  const map = useMap();
  const poner = useCallback(
    (hueco: HTMLElement) => {
      const control = L.control.attribution({ prefix: PREFIJO }).addTo(map);
      hueco.append(control.getContainer()!);
      // Tocar la «i» no es tocar el mapa.
      L.DomEvent.disableClickPropagation(hueco.parentElement!);
      return () => void control.remove();
    },
    [map],
  );
  return (
    <Creditos
      contenedor={map.getContainer()}
      activo
      filtros={filtros}
      familiares={familiares}
      poner={poner}
      onAlto={onAlto}
      className="z-[1000]"
    />
  );
}

/** El aviso elegido (o el señalado en la lista), encima de su punto y por debajo de los contactos. El toque pasa de largo hasta el punto. */
function SobreElPunto({
  posicion,
  categoria,
  senalado = false,
}: {
  posicion: Coordenada;
  categoria: IdCategoria;
  senalado?: boolean;
}) {
  const Punto = senalado ? PuntoSenalado : PuntoElegido;
  const [caja] = useState(() => document.createElement("div"));
  const icono = useMemo(
    () => L.divIcon({ className: "", html: caja, iconSize: [22, 22], iconAnchor: [11, 11] }),
    [caja],
  );
  return (
    <Marker
      position={[posicion.lat, posicion.lng]}
      icon={icono}
      interactive={false}
      keyboard={false}
      zIndexOffset={senalado ? 200 : 250}
    >
      {createPortal(
        <Punto categoria={categoria} color={obtenerCategoria(categoria).color} />,
        caja,
      )}
    </Marker>
  );
}

export default function MapaLeaflet({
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
}: PropsMapa) {
  const mapa = useRef<L.Map>(null);
  const destino = useRef<Destino | null>(null);
  const escritorio = useEscritorio();
  const creditos = useCreditos();
  const altoCreditos = useRef(0);
  altoCreditos.current = creditos.alto;
  const marcadores = useMemo(() => {
    const posiciones = posicionesParaMapa(reportes);
    return reportes.map((reporte) => ({
      reporte,
      posicion: posiciones.get(reporte.id) ?? reporte.coordenada,
      icono: iconoReporte(reporte.categoria),
    }));
  }, [reportes]);
  const posiciones = useMemo(() => marcadores.map((m) => m.posicion), [marcadores]);
  const elegido = marcadores.find(({ reporte }) => reporte.id === marcado);
  const apuntado = marcadores.find(({ reporte }) => reporte.id === senalado);
  // Un icono nuevo rehace el marcador, y el dedo que lo estaba tocando pierde el gesto: solo cuando cambian los contactos.
  const iconosDeContacto = useMemo(
    () => new Map((contactos ?? []).map((c) => [c.id, iconoContacto(c.nombre, c.enRiesgo)])),
    [contactos],
  );
  const { estilo } = useEstilo();
  const demas = opacidadDeLosDemas(estilo.contraste);
  // Leaflet no mira esta preferencia por su cuenta; MapLibre sí.
  const animar = !window.matchMedia(MENOS_MOVIMIENTO).matches;

  return (
    <MapContainer
      ref={mapa}
      center={[centro.lat, centro.lng]}
      zoom={zoom}
      zoomControl={false}
      attributionControl={false}
      zoomAnimation={animar}
      fadeAnimation={animar}
      scrollWheelZoom
      className="mapa-oscuro h-full w-full"
    >
      <TileLayer
        attribution={`&copy; <a ${APARTE} href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>`}
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        maxZoom={19}
      />

      {/* Botones + y − para quien no puede hacer pinza (V2-004). */}
      <ZoomControl position="bottomright" zoomInTitle="Acercar el mapa" zoomOutTitle="Alejar el mapa" />
      <AjustarTamano />
      <ColocarZoom filtros={filtros} />
      <VigilaVista
        posiciones={posiciones}
        contactos={contactos}
        filtros={filtros}
        creditos={creditos.alto}
        onVista={onVista}
        onFamiliares={creditos.onFamiliares}
      />
      <Encuadre onMover={onMover} destino={destino} />
      <Seguir
        lat={centro.lat}
        lng={centro.lng}
        zoom={zoom}
        intento={intento}
        animar={animar}
        seleccionado={seleccionado}
        filtros={filtros}
        creditos={altoCreditos}
        siSeVe={seleccionado !== null && escritorio ? onMover : null}
        destino={destino}
      />

      {marcadores.map(({ reporte, icono, posicion }) => (
        <Marker
          key={reporte.id}
          position={[posicion.lat, posicion.lng]}
          icon={icono}
          title={`${obtenerCategoria(reporte.categoria).nombre} en ${reporte.zonaNombre}`}
          eventHandlers={{
            // Este mapa no agrupa: de lejos, los de una esquina están uno encima de otro y solo se alcanza el último.
            click: () => {
              const sueltos = (mapa.current?.getZoom() ?? 0) >= ZOOM_SUELTOS;
              const vecinos = sueltos ? [] : reportes.filter((r) => mismaEsquina(r, reporte)).map((r) => r.id);
              if (!onGrupo(vecinos)) onSeleccionar(reporte.id);
            },
            mouseover: () => onApuntar(reporte.id),
            mouseout: () => onApuntar(null),
          }}
          opacity={seleccionado === null || seleccionado === reporte.id ? 1 : demas}
        />
      ))}
      {/* El lugar del aviso elegido, a trazos: es aproximado. Va en la coordenada guardada. */}
      {elegido ? (
        <Circle
          center={[elegido.reporte.coordenada.lat, elegido.reporte.coordenada.lng]}
          radius={RADIO_APROXIMADO_M}
          className="radio-aviso"
          interactive={false}
          pathOptions={{ weight: 1.5, dashArray: "6 4", opacity: 0.8, fillOpacity: 0.1 }}
        />
      ) : null}
      <AnimatePresence>
        {elegido ? (
          <SobreElPunto
            key={elegido.reporte.id}
            posicion={elegido.posicion}
            categoria={elegido.reporte.categoria}
          />
        ) : null}
      </AnimatePresence>
      <AnimatePresence>
        {apuntado ? (
          <SobreElPunto
            key={apuntado.reporte.id}
            posicion={apuntado.posicion}
            categoria={apuntado.reporte.categoria}
            senalado
          />
        ) : null}
      </AnimatePresence>

      {/* Circulo de cuidado: el radio de aviso; con una ubicación aproximada, su margen y a trazos (V2-161). */}
      {(contactos ?? []).map((contacto) => (
        <Circle
          // Leaflet solo lee la clase al crear el círculo: si cambia el riesgo, es otro círculo.
          key={`radio-${contacto.id}-${contacto.enRiesgo}-${contacto.margenM !== null}`}
          // Va aquí y no en `pathOptions`, que se aplica después de crearlo y se perdía.
          className={
            contacto.enRiesgo && contacto.margenM === null ? "radio-contacto radio-contacto-alerta" : "radio-contacto"
          }
          center={[contacto.coordenada.lat, contacto.coordenada.lng]}
          radius={contacto.margenM ?? contacto.radioAvisoM}
          pathOptions={{
            color: contacto.enRiesgo && contacto.margenM === null ? "#f97c7c" : "#e6eaf2",
            weight: contacto.enRiesgo && contacto.margenM === null ? BORDE_RADIO.alerta : BORDE_RADIO.contacto,
            opacity: contacto.margenM !== null ? 0.8 : 0.45,
            fillOpacity: 0.06,
            dashArray: contacto.margenM !== null ? "5 4" : undefined,
          }}
        />
      ))}

      {(contactos ?? []).map((contacto) => (
        <Marker
          // Leaflet solo lee el título al crear el marcador: si cambia, es otro marcador.
          key={`${contacto.id}-${nombreEnElMapa(contacto)}`}
          position={[contacto.coordenada.lat, contacto.coordenada.lng]}
          icon={iconosDeContacto.get(contacto.id)}
          // Leaflet no usa `alt` en un marcador div: el nombre accesible es el title (V1-042).
          title={nombreEnElMapa(contacto)}
          // Quien tiene un aviso cerca queda por encima de los demás contactos.
          zIndexOffset={contacto.enRiesgo ? 750 : 500}
        >
          <Tooltip direction="top" offset={[0, -16]}>
            {contacto.nombre}
          </Tooltip>
        </Marker>
      ))}

      {/* Circulo de precision: se dibuja el margen real del GPS en vez de fingir un punto exacto. */}
      {posicionUsuario && precisionUsuarioM && precisionUsuarioM > 30 ? (
        <Circle
          center={[posicionUsuario.lat, posicionUsuario.lng]}
          radius={precisionUsuarioM}
          className="radio-precision"
          pathOptions={{
            color: "#66a9fa",
            weight: 1,
            opacity: 0.4,
            fillOpacity: 0.08,
          }}
        />
      ) : null}

      {posicionUsuario ? (
        <>
          <CircleMarker
            center={[posicionUsuario.lat, posicionUsuario.lng]}
            radius={6}
            className="punto-yo"
            interactive={false}
            pathOptions={{ weight: 2.5, fillOpacity: 1 }}
          />
          <Marker
            position={[posicionUsuario.lat, posicionUsuario.lng]}
            icon={ICONO_USUARIO}
            zIndexOffset={1000}
            interactive={false}
            keyboard={false}
          />
        </>
      ) : null}
      <CreditosLeaflet filtros={filtros} familiares={creditos.familiares} onAlto={creditos.onAlto} />
    </MapContainer>
  );
}
