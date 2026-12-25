"use client";

import type * as MapLibreGL from "maplibre-gl";
import { useEffect, useMemo, useRef } from "react";
import { useEstilo } from "@/components/proveedores/EstiloProvider";
import { obtenerCategoria } from "@/lib/categorias";
import { coloresDeCategoria } from "@/lib/estilos/fijos";
import { avisosAGeoJSON, circulosAGeoJSON, type CirculoEnMapa } from "@/lib/mapa/geojson";
import { BORDE_RADIO, htmlDeContacto } from "@/lib/mapa/contacto";
import { ORIGEN_MAPA, urlEstiloMapa } from "@/lib/mapa/estilo";
import { paletaMapa } from "@/lib/mapa/paleta";
import { coordenadaDeDistrito, listaDistritos } from "@/lib/zonas";
import type { ContactoEnMapa, PropsMapa } from "./tipos";
import { CapaAgrupada, CapaDistritos, ControlesMapa, Mapa, useMapa } from "./mapcn/mapa";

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

/** Vuela al destino cuando cambia, incluso si es el mismo punto (`intento`). */
function Seguir({
  lat,
  lng,
  zoom,
  clave,
}: {
  lat: number;
  lng: number;
  zoom: number;
  /** Cambia cuando la persona pide ir a un sitio (botón, aviso): ahí se vuela. Si no, se salta. */
  clave: string;
}) {
  const { mapa } = useMapa();
  const clavePrevia = useRef(clave);
  useEffect(() => {
    if (!mapa) return;
    // También en el primer paso: el mapa se crea con el encuadre que había al empezar a
    // descargar, y los avisos o la ubicación pueden haber llegado mientras tanto.
    // Un cambio por datos que llegan tarde (avisos, ubicación) se aplica sin animación, para que
    // el encuadre final no dependa de cuánto tardó cada cosa; un pedido de la persona vuela.
    if (clavePrevia.current !== clave) {
      clavePrevia.current = clave;
      mapa.flyTo({ center: [lng, lat], zoom, duration: 600 });
    } else {
      mapa.jumpTo({ center: [lng, lat], zoom });
    }
  }, [mapa, clave, lat, lng, zoom]);
  return null;
}

/** Radios de aviso de los contactos y precisión del GPS, como polígonos. */
function CapaCirculos({ circulos }: { circulos: CirculoEnMapa[] }) {
  const { mapa, listo } = useMapa();
  const { estilo } = useEstilo();
  const datos = useMemo(() => circulosAGeoJSON(circulos), [circulos]);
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
        "line-opacity": 0.6,
      },
    });
    return () => {
      try {
        for (const id of [`${CAPA_CIRCULOS}-borde`, CAPA_CIRCULOS]) {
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
      area.setAttribute(
        "aria-label",
        `${c.nombre}, comparte su ubicación${c.enRiesgo ? ", con un aviso cerca" : ""}`,
      );
      creados.push(
        new lib.Marker({ element: area })
          .setLngLat([c.coordenada.lng, c.coordenada.lat])
          .addTo(mapa),
      );
    }
    if (posicionUsuario) {
      const el = document.createElement("div");
      el.className = "pulso-yo";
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
  posicionUsuario,
  contactos,
  precisionUsuarioM,
  intento,
  onMover,
  onSeleccionar,
  onFallo,
  onListo,
}: PropsMapa) {
  const { estilo } = useEstilo();

  const datos = useMemo(
    () => avisosAGeoJSON(reportes, (id) => obtenerCategoria(id).nombre),
    [reportes],
  );

  const circulos = useMemo<CirculoEnMapa[]>(() => {
    const lista: CirculoEnMapa[] = (contactos ?? []).map((c) => ({
      centro: c.coordenada,
      radioM: c.radioAvisoM,
      tipo: c.enRiesgo ? "alerta" : "contacto",
    }));
    if (posicionUsuario && precisionUsuarioM && precisionUsuarioM > 30) {
      lista.push({ centro: posicionUsuario, radioM: precisionUsuarioM, tipo: "precision" });
    }
    return lista;
  }, [contactos, posicionUsuario, precisionUsuarioM]);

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
    () => ({
      type: "FeatureCollection",
      features: listaDistritos().flatMap((nombre) => {
        const c = coordenadaDeDistrito(nombre);
        return c
          ? [
              {
                type: "Feature" as const,
                properties: { nombre },
                geometry: { type: "Point" as const, coordinates: [c.lng, c.lat] },
              },
            ]
          : [];
      }),
    }),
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
      <Seguir
        lat={centro.lat}
        lng={centro.lng}
        zoom={zoom}
        clave={`${intento}:${seleccionado ?? ""}`}
      />
      <CapaDistritos distritos={distritos} texto={paleta.texto} halo={paleta.halo} />
      <CapaCirculos circulos={circulos} />
      <CapaAgrupada
        datos={datos as unknown as GeoJSON.FeatureCollection<GeoJSON.Point>}
        seleccionado={seleccionado}
        colores={coloresCapa}
        onAvisoClick={onSeleccionar}
      />
      <Marcadores contactos={contactos ?? []} posicionUsuario={posicionUsuario} />
      <ControlesMapa className="right-3" />
    </Mapa>
  );
}
