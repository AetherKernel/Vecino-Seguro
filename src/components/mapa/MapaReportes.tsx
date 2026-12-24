"use client";

import { useEffect, useMemo, useState } from "react";
import { AccesoRapido } from "@/components/inicio/AccesoRapido";
import { useApp } from "@/components/proveedores/AppProvider";
import { useUbicacion } from "@/components/proveedores/UbicacionProvider";
import { TarjetaReporte } from "@/components/reportes/TarjetaReporte";
import { useCirculo } from "@/components/proveedores/CirculoProvider";
import { TarjetaSismo } from "@/components/sismos/ListaSismos";
import { useSismosOficiales } from "@/components/sismos/useSismosOficiales";
import { Icono } from "@/components/ui/Icono";
import { bajoDemanda, type FalloDeCarga } from "@/components/ui/bajoDemanda";
import { BotonReintento } from "@/components/ui/BotonReintento";
import { Aviso } from "@/components/ui/primitivos";
import { CATEGORIAS } from "@/lib/categorias";
import { CONFIG } from "@/lib/config";
import { estadoDeContacto, reporteMasCercano } from "@/lib/circulo";
import { conexionLenta } from "@/lib/mapa/conexion";
import { encuadreInicial, fijarEncuadre, SIN_DATOS_ENCUADRE } from "@/lib/mapa/encuadre";
import { paletaMapa } from "@/lib/mapa/paleta";
import { urlEstiloMapa } from "@/lib/mapa/estilo";
import { cargarMapLibre } from "@/lib/mapa/biblioteca";
import { precalentarEstilo } from "@/lib/mapa/precarga";
import { textoSinAvisos } from "@/lib/mapa/textos";
import { soportaWebGL2 } from "@/lib/mapa/webgl";
import { HojaDetalle } from "@/components/reportes/HojaDetalleBajoDemanda";
import { useEstilo } from "@/components/proveedores/EstiloProvider";
import { BotonTrafico } from "./BotonTrafico";
import type { ContactoEnMapa, PropsMapa } from "./tipos";
import { PASOS_PARA_ACTIVAR_UBICACION } from "@/lib/circulo-compartir";
import type { Coordenada, IdCategoria, Reporte } from "@/lib/tipos";
import { textoSinSismos } from "@/lib/sismos-oficiales";

/**
 * Filtro de fechas del mapa (ADR-043). "Siempre" muestra todo lo que la red todavia
 * conserva: la historia reciente de la zona es parte del valor.
 */
const RANGOS_FECHA = [
  { id: "24h", etiqueta: "Hoy", ms: 24 * 3_600_000 },
  { id: "7d", etiqueta: "7 días", ms: 7 * 24 * 3_600_000 },
  { id: "30d", etiqueta: "30 días", ms: 30 * 24 * 3_600_000 },
  { id: "todo", etiqueta: "Siempre", ms: null },
] as const;

type IdRango = (typeof RANGOS_FECHA)[number]["id"];

/**
 * Pantalla de mapa (ADR-119). El mapa principal es MapLibre con un mapa base de OpenFreeMap;
 * Leaflet queda como respaldo cuando el navegador no tiene WebGL2. Los dos se cargan solo en
 * el navegador y solo al entrar aquí: tocan `window` al importarse y pesan demasiado para la
 * portada.
 */
const CargandoMapa = () => {
  // El color del suelo del mapa que viene (el del estilo), no un hueco de otro color: al
  // aparecer el mapa solo se dibujan las calles encima.
  const { estilo } = useEstilo();
  const p = paletaMapa(estilo);
  return (
    <div
      className="grid h-full w-full place-items-center text-xs"
      style={{ background: p.fondo, color: p.texto }}
    >
      Cargando mapa…
    </div>
  );
};

/**
 * «No pudimos cargar el mapa»: la lista de abajo no depende de él. No flota: su margen de arriba es
 * lo que ocupan los filtros (dos filas de 44 px más sus espacios; una en pantallas bajas) y el
 * recuadro del mapa crece con ella (`data-fallo-mapa`), así cabe entera con letra grande (V2-047).
 */
function TarjetaFalloMapa({ fallos, onReintentar }: { fallos: number; onReintentar: () => void }) {
  return (
    <div
      role="alert"
      data-fallo-mapa=""
      className="tarjeta relative z-[1100] mb-2 ml-3 mr-16 mt-[calc(88px+1.875rem)] space-y-2 self-center p-3 text-center [@media(max-height:500px)]:mt-[calc(44px+1rem)]"
    >
      <p className="text-sm font-semibold text-texto">No pudimos cargar el mapa</p>
      <p className="text-xs leading-relaxed text-suave">
        {fallos > 1
          ? "Sigue sin cargar. Tus avisos están aquí abajo, en la lista. Si tienes conexión, recarga la página."
          : "Tus avisos siguen aquí abajo, en la lista. Revisa tu conexión y vuelve a intentar."}
      </p>
      <BotonReintento
        fallos={fallos}
        reintentar={onReintentar}
        className="toque mx-auto rounded-xl bg-marca px-4 text-sm font-semibold text-sobre-marca"
      />
    </div>
  );
}

// El buscador (Base UI) y los dos mapas se descargan al usarse: no viajan con la pantalla. Si una
// descarga falla se dice en su sitio y se puede reintentar; el resto de la pantalla sigue.
const BuscarDistrito = bajoDemanda(
  () => import("./BuscarDistrito").then((m) => m.BuscarDistrito),
  {
    cargando: () => (
      <div aria-hidden="true" className="toque rounded-xl border border-borde bg-superficie" />
    ),
    fallo: (_props, { reintentar, fallos }) => (
      <BotonReintento
        fallos={fallos}
        reintentar={reintentar}
        textoReintentar="No pudimos cargar el buscador. Toca para reintentar."
        textoRecargar="El buscador sigue sin cargar. Toca para recargar la página."
        className="toque w-full rounded-xl border border-borde bg-superficie px-3 text-left text-sm text-suave"
      />
    ),
  },
);
const opcionesMapa = {
  cargando: CargandoMapa,
  fallo: (_props: unknown, { reintentar, fallos }: FalloDeCarga) => (
    <TarjetaFalloMapa fallos={fallos} onReintentar={reintentar} />
  ),
};
const MapaMapLibre = bajoDemanda<PropsMapa>(
  () => import("./MapaMapLibre").then((m) => m.default),
  opcionesMapa,
);
const MapaLeaflet = bajoDemanda<PropsMapa>(
  () => import("./MapaLeaflet").then((m) => m.default),
  opcionesMapa,
);

export function MapaReportes() {
  const { reportes, cargando, errorRed } = useApp();
  const { contactos } = useCirculo();
  const [filtro, setFiltro] = useState<IdCategoria | null>(null);
  const [rango, setRango] = useState<IdRango>("todo");
  const [seleccionado, setSeleccionado] = useState<string | null>(null);
  // Sismos oficiales del IGP (ADR-042): visibles sin cuenta, con su mapa de intensidad.
  const sismos = useSismosOficiales();
  /** Ultimo encuadre que dejo el usuario. Se respeta al cerrar la hoja o cambiar filtro. */
  const [vista, setVista] = useState<{ centro: Coordenada; zoom: number } | null>(null);
  /** Se incrementa en cada toque para poder repetir el vuelo al mismo punto. */
  const [intento, setIntento] = useState(0);
  /**
   * Qué mapa se dibuja. `null` hasta saber si hay WebGL2: así no se descarga uno para tirarlo.
   * Si MapLibre no puede dibujar (sin WebGL2), se cae a Leaflet; si el mapa base no responde,
   * se avisa y se ofrece reintentar, y los avisos siguen en la lista de abajo.
   */
  const [motor, setMotor] = useState<"maplibre" | "leaflet" | null>(null);
  /** Se abrió el mapa ligero por la conexión (ahorro de datos o 2G/3G); la persona puede pedir el completo. */
  const [ligeroPorRed, setLigeroPorRed] = useState(false);
  const [falloBase, setFalloBase] = useState(false);
  const [reintentos, setReintentos] = useState(0);
  /** Los reintentos seguidos sin éxito: al segundo fallo se ofrece recargar. */
  const [reintentosFallidos, setReintentosFallidos] = useState(0);
  const { estilo } = useEstilo();
  useEffect(() => {
    const conWebGL = soportaWebGL2();
    // Con ahorro de datos o conexión lenta se abre el mapa ligero sin descargar el completo.
    const lenta = conWebGL && conexionLenta();
    setLigeroPorRed(lenta);
    setMotor(conWebGL && !lenta ? "maplibre" : "leaflet");
    // Mientras baja la biblioteca del mapa, ya se pide el estilo (ADR-119).
    if (conWebGL && !lenta) {
      precalentarEstilo(urlEstiloMapa(estilo.mapaBase));
      void cargarMapLibre().catch(() => undefined);
    }
    // Solo al entrar: cambiar de estilo base dentro de la pantalla lo resuelve el mapa.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const abrirMapaCompleto = () => {
    setLigeroPorRed(false);
    setMotor("maplibre");
    precalentarEstilo(urlEstiloMapa(estilo.mapaBase));
    void cargarMapLibre().catch(() => undefined);
  };
  /** Si el mapa termina de cargar tarde, la tarjeta de fallo sobra (V2-020). */
  const alListoMapa = () => {
    setFalloBase(false);
    setReintentosFallidos(0);
  };
  const alFallarMapa = (motivo: string) => {
    if (motivo === "webgl") setMotor("leaflet");
    else setFalloBase(true);
  };
  /** Se muestra cómo activar la ubicación cuando el navegador la tiene bloqueada (V1-002). */
  const [ayudaBloqueo, setAyudaBloqueo] = useState(false);
  // La ubicacion viene del proveedor compartido: se mantiene al cambiar de pestana y
  // no depende de estar logueado (ADR-023).
  const {
    coordenada: posicionUsuario,
    precisionM,
    estado: estadoUbicacion,
    solicitar,
  } = useUbicacion();

  const visibles = useMemo(() => {
    const ms = RANGOS_FECHA.find((r) => r.id === rango)?.ms ?? null;
    const desde = ms === null ? null : Date.now() - ms;
    return reportes.filter(
      (r) => (filtro === null || r.categoria === filtro) && (desde === null || r.creadoEn >= desde),
    );
  }, [filtro, rango, reportes]);

  const detalle: Reporte | null = useMemo(
    () => reportes.find((r) => r.id === seleccionado) ?? null,
    [reportes, seleccionado],
  );

  // Contactos que estan compartiendo ubicacion, con su radio de aviso.
  const contactosEnMapa = useMemo<ContactoEnMapa[]>(() => {
    const ahora = Date.now();
    return contactos.flatMap((contacto) => {
      if (estadoDeContacto(contacto, ahora) !== "en_linea" || !contacto.coordenada) return [];
      const cercano = reporteMasCercano(contacto, reportes, ahora);
      return [
        {
          id: contacto.id,
          nombre: contacto.nombre,
          coordenada: contacto.coordenada,
          enRiesgo: cercano !== null && cercano.distanciaM <= contacto.radioAvisoM,
          radioAvisoM: contacto.radioAvisoM,
        },
      ];
    });
  }, [contactos, reportes]);

  // Antes de que la persona mueva el mapa: lo que muestra a la vez los avisos de la red (todos,
  // no los filtrados: filtrar no debe cambiar de distrito) y su ubicación.
  const [datosEncuadre, setDatosEncuadre] = useState(SIN_DATOS_ENCUADRE);
  useEffect(() => {
    setDatosEncuadre((previo) => fijarEncuadre(previo, { usuario: posicionUsuario, avisos: reportes }));
  }, [posicionUsuario, reportes]);
  const inicial = useMemo(
    () => encuadreInicial(datosEncuadre.usuario, datosEncuadre.avisos),
    [datosEncuadre],
  );

  const centro = useMemo<Coordenada>(() => {
    if (detalle) return detalle.coordenada;
    if (vista) return vista.centro;
    return inicial.centro;
  }, [detalle, inicial, vista]);

  const zoom = detalle ? 16 : (vista?.zoom ?? inicial.zoom);

  const ubicarme = () => {
    // Si ya se conoce la posicion, centrar. Si no, pedir el permiso — que exige
    // este gesto del usuario para que el navegador no lo bloquee de entrada.
    setIntento((n) => n + 1);
    if (posicionUsuario) {
      setSeleccionado(null);
      setVista({ centro: posicionUsuario, zoom: 15 });
      return;
    }
    solicitar();
    if (estadoUbicacion === "denegada") setAyudaBloqueo(true);
  };

  /** El buscador lleva el mapa al distrito elegido, con el mismo vuelo que «Mi ubicación». */
  /** El distrito que se buscó aquí: el enlace de tráfico va a ese centro, no al de Lima (V2-012). */
  const [centroBuscado, setCentroBuscado] = useState<Coordenada | null>(null);
  const irADistrito = (_distrito: string, centroDistrito: Coordenada) => {
    setCentroBuscado(centroDistrito);
    setIntento((n) => n + 1);
    setSeleccionado(null);
    setVista({ centro: centroDistrito, zoom: 13 });
  };

  return (
    <div className="flex flex-col">
      <div className="px-4 pb-3">
        <BuscarDistrito onElegir={irADistrito} />
      </div>
      {/*
        `isolate` es importante y no es decorativo: Leaflet usa z-index hasta 1000 en sus
        propios controles y su contenedor NO crea contexto de apilamiento, asi que sin esto
        compiten en el mismo plano que la barra de pestanas (z-50), la hoja de detalle
        (z-60) y la bienvenida (z-100) — cualquiera de ellas podria quedar por debajo del
        mapa. Aislando aqui, todo lo de Leaflet queda encerrado en esta caja.

        `min-h` evita que en horizontal el mapa se quede en ~170 px, donde los chips de
        arriba y los botones de abajo se lo comen entero.
      */}
      {/* El mapa se dibuja en un canvas: los avisos, completos, están en la lista de abajo (V2-014). */}
      <a
        href="#lista-avisos"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById("lista-avisos")?.focus();
        }}
        className="sr-only focus:not-sr-only focus:mx-4 focus:mb-2 focus:flex focus:min-h-11 focus:items-center focus:rounded-xl focus:bg-superficie-alta focus:px-4 focus:text-sm focus:font-semibold focus:text-texto"
      >
        Ir a la lista de avisos
      </a>
      <div
        role="region"
        aria-label="Mapa de avisos. Los avisos también están en la lista debajo del mapa."
        className="recuadro-mapa relative isolate h-[50dvh] min-h-[200px] w-full overflow-hidden border-b border-borde md:h-[58dvh]"
      >
        {motor === null ? (
          <CargandoMapa />
        ) : (
          (() => {
            const propiedades = {
              reportes: visibles,
              centro,
              zoom,
              seleccionado,
              posicionUsuario,
              contactos: contactosEnMapa,
              precisionUsuarioM: precisionM,
              intento,
              onMover: (c: Coordenada, z: number, porUsuario?: boolean) => {
                // Un vuelo o salto de la propia pantalla no cuenta como «la persona movió el mapa».
                if (porUsuario !== false) setVista({ centro: c, zoom: z });
              },
              onSeleccionar: setSeleccionado,
            };
            return motor === "maplibre" ? (
              <MapaMapLibre key={reintentos} {...propiedades} onFallo={alFallarMapa} onListo={alListoMapa} />
            ) : (
              <MapaLeaflet {...propiedades} />
            );
          })()
        )}

        {falloBase ? (
          <TarjetaFalloMapa
            fallos={reintentosFallidos + 1}
            onReintentar={() => {
              setFalloBase(false);
              setReintentos((n) => n + 1);
              setReintentosFallidos((n) => n + 1);
            }}
          />
        ) : null}

        {/*
          El envoltorio deja pasar los gestos al mapa; solo la tira de chips los captura.
          Antes el `pointer-events-none` estaba en el propio contenedor con scroll, asi que
          a 320 px los chips median 430 px y no habia forma de arrastrar para alcanzar el
          ultimo: el filtro de sismos era inaccesible.
        */}
        <div className="pointer-events-none absolute inset-x-0 top-0 z-[1100] flex flex-col gap-1.5 px-3 py-3 [@media(max-height:500px)]:flex-row [@media(max-height:500px)]:py-2">
          {/* Fila 2 (ADR-043): el rango de fechas, debajo del tipo de hallazgo. */}
          <div className="sin-barra-scroll pointer-events-auto order-2 flex min-w-0 max-w-full gap-1.5 overflow-x-auto [@media(max-height:500px)]:flex-1">
            {RANGOS_FECHA.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => setRango(r.id)}
                aria-pressed={rango === r.id}
                className={`toque flex shrink-0 items-center rounded-full border px-3 text-xs font-medium backdrop-blur transition ${
                  rango === r.id
                    ? "chip-info border-info/50 text-info"
                    : "border-borde bg-superficie text-suave"
                }`}
              >
                {r.etiqueta}
              </button>
            ))}
          </div>

          <div className="sin-barra-scroll pointer-events-auto order-1 flex min-w-0 max-w-full gap-1.5 overflow-x-auto [@media(max-height:500px)]:flex-1">
            <button
              type="button"
              onClick={() => setFiltro(null)}
              aria-pressed={filtro === null}
              className={`toque flex shrink-0 items-center rounded-full border px-3.5 text-xs font-medium backdrop-blur transition ${
                filtro === null
                  ? "chip-marca border-marca/50 text-marca"
                  : "border-borde bg-superficie text-suave"
              }`}
            >
              Todo ({reportes.length})
            </button>
            {CATEGORIAS.map((c) => {
              const total = reportes.filter((r) => r.categoria === c.id).length;
              const activo = filtro === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setFiltro(activo ? null : c.id)}
                  aria-pressed={activo}
                  className={`toque flex shrink-0 items-center rounded-full border px-3.5 text-xs font-medium backdrop-blur transition ${
                    activo ? "" : "border-borde bg-superficie text-suave"
                  }`}
                  style={
                    activo
                      ? {
                          backgroundColor: c.color,
                          borderColor: c.color,
                          color: "var(--color-fondo)",
                        }
                      : undefined
                  }
                  aria-label={c.id === "sismo_sentido" ? `Sismos sentidos por vecinos (${total})` : undefined}
                >
                  {c.id === "sismo_sentido" ? "Sentido" : c.nombre.split(" ")[0]} ({total})
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          onClick={ubicarme}
          disabled={estadoUbicacion === "buscando"}
          aria-label={posicionUsuario ? "Centrar en mi ubicación" : "Mostrar mi ubicación"}
          className={`toque absolute bottom-9 right-3 z-[1100] grid place-items-center rounded-full border shadow-lg backdrop-blur transition ${
            posicionUsuario
              ? "chip-info border-info/50 text-info"
              : "border-borde bg-superficie text-suave"
          } ${estadoUbicacion === "buscando" ? "animate-pulse" : ""}`}
        >
          <Icono nombre="ubicacion" className="h-5 w-5" />
        </button>

        {!posicionUsuario && estadoUbicacion !== "no_soportada" ? (
          <button
            type="button"
            onClick={ubicarme}
            className="chip-ubicacion toque absolute bottom-9 left-3 z-[1100] flex max-w-[calc(100%-2.5rem-136px)] items-center gap-2 rounded-[22px] border border-borde bg-superficie px-[clamp(8px,calc(20px-0.375rem),14px)] py-1.5 text-center text-xs font-medium leading-tight wrap-anywhere text-suave shadow-lg backdrop-blur"
          >
            {estadoUbicacion === "denegada"
              ? "Ubicación bloqueada"
              : estadoUbicacion === "buscando"
                ? "Buscando…"
                : "Ver mi ubicación"}
          </button>
        ) : null}
      </div>

      {ligeroPorRed && motor === "leaflet" ? (
        <div className="flex items-center justify-between gap-3 border-b border-borde px-4 py-2">
          <p className="text-xs leading-snug text-suave">
            Mapa ligero: tu conexión es lenta o tienes el ahorro de datos activado.
          </p>
          <button
            type="button"
            onClick={abrirMapaCompleto}
            className="toque shrink-0 rounded-xl border border-borde bg-superficie-alta px-3 text-xs font-semibold text-texto"
          >
            Abrir mapa completo
          </button>
        </div>
      ) : null}

      {/* El tráfico va debajo del mapa: arriba le quitaba al mapa casi la mitad de la pantalla del celular. */}
      <div className="px-4 pt-3">
        <BotonTrafico centroBuscado={centroBuscado} />
      </div>

      {ayudaBloqueo && estadoUbicacion === "denegada" && !posicionUsuario ? (
        <div className="px-4 pt-3" role="status">
          <Aviso tono="info" icono="ubicacion">
            La ubicación está bloqueada para este sitio. {PASOS_PARA_ACTIVAR_UBICACION}
          </Aviso>
        </div>
      ) : null}

      <div id="lista-avisos" tabIndex={-1} className="space-y-2 p-4 outline-none">
        <div className="flex items-center justify-between gap-3">
          <h2 className="etiqueta-seccion">
            {visibles.length} reporte{visibles.length === 1 ? "" : "s"}
            {rango !== "todo" ? ` · ${RANGOS_FECHA.find((r) => r.id === rango)?.etiqueta}` : ""}
          </h2>
          <div className="flex items-center gap-2">
            {reportes.some((r) => r.esSemilla) ? (
              <span className="text-xs text-tenue">Incluye datos sembrados de demo</span>
            ) : null}
            {/* Mirar el mapa no pide cuenta (ADR-043); entrar queda a un toque. */}
            <AccesoRapido />
          </div>
        </div>

        {errorRed ? (
          <div role="alert">
            <Aviso tono="alerta" icono="alerta">
              {errorRed}
            </Aviso>
          </div>
        ) : null}

        {cargando ? (
          <p className="py-8 text-center text-sm text-tenue">Cargando la red…</p>
        ) : visibles.length === 0 ? (
          errorRed ? null : (
            <p className="py-8 text-center text-sm leading-relaxed text-tenue">
              {textoSinAvisos({
                hayAvisos: reportes.length > 0,
                conCategoria: filtro !== null,
                conPeriodo: rango !== "todo",
                modoApi: CONFIG.modoRegistro === "api",
                sinSismos: sismos.noDisponible,
              })}
            </p>
          )
        ) : (
          visibles.map((reporte) => (
            <TarjetaReporte
              key={reporte.id}
              reporte={reporte}
              activo={reporte.id === seleccionado}
              onClick={() => setSeleccionado(reporte.id)}
            />
          ))
        )}
      </div>

      {/* --- Sismos oficiales (ADR-042) ------------------------------------ */}
      <section className="space-y-2 px-4 pb-4">
        <div className="flex items-baseline justify-between">
          <h2 className="etiqueta-seccion">Sismos recientes · IGP</h2>
          {sismos.degradado && !sismos.noDisponible ? (
            <span className="text-xs text-ambar">El IGP no responde ahora</span>
          ) : null}
        </div>

        {sismos.cargando ? (
          <p className="py-4 text-center text-sm text-tenue">Consultando al IGP…</p>
        ) : sismos.sismos.length === 0 ? (
          <p className="py-4 text-center text-sm text-tenue">
            {textoSinSismos(sismos)}
          </p>
        ) : (
          sismos.sismos
            .slice(0, 3)
            .map((entrada) => (
              <TarjetaSismo
                key={entrada.sismo.id}
                entrada={entrada}
                mapa={sismos.mapaDe(entrada.sismo.id)}
                onResponder={(intensidad) => sismos.responder(entrada.sismo.id, intensidad)}
              />
            ))
        )}
      </section>

      {detalle ? <HojaDetalle reporte={detalle} onCerrar={() => setSeleccionado(null)} /> : null}
    </div>
  );
}
