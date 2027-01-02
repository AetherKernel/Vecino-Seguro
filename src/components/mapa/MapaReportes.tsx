"use client";

import * as m from "motion/react-m";
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AccesoRapido } from "@/components/inicio/AccesoRapido";
import { AvisoListaIncompleta } from "@/components/mapa/AvisoListaIncompleta";
import { useMovimiento } from "@/components/movimiento/ProveedorMovimiento";
import { Relevo } from "@/components/movimiento/Relevo";
import { PieLegal } from "@/components/navegacion/PieLegal";
import { RedesSociales } from "@/components/promocion/RedesSociales";
import { LlamarEmergencia } from "@/components/emergencia/LlamarEmergencia";
import { useApp } from "@/components/proveedores/AppProvider";
import { useUbicacion } from "@/components/proveedores/UbicacionProvider";
import { TarjetaReporte } from "@/components/reportes/TarjetaReporte";
import { useCirculo } from "@/components/proveedores/CirculoProvider";
import { AlertasDeAndroid } from "@/components/sismos/AlertasDeAndroid";
import { TarjetaSismo, TituloSismos } from "@/components/sismos/ListaSismos";
import { useSismosOficiales } from "@/components/sismos/useSismosOficiales";
import { Boton } from "@/components/ui/Boton";
import { GrupoChips } from "@/components/ui/GrupoChips";
import { Icono } from "@/components/ui/Icono";
import { bajoDemanda, type FalloDeCarga } from "@/components/ui/bajoDemanda";
import { BotonReintento } from "@/components/ui/BotonReintento";
import { Aviso } from "@/components/ui/primitivos";
import { useSinConexion } from "@/components/ui/useSinConexion";
import { useSinToqueRepetido } from "@/components/ui/useSinToqueRepetido";
import { CATEGORIAS, nombreCorto, obtenerCategoria } from "@/lib/categorias";
import { CONFIG } from "@/lib/config";
import { conUbicacionVigente, estadoDeContacto, reporteMasCercano } from "@/lib/circulo";
import { plazosRecienTerminados, textoPlazoEnElMapa } from "@/lib/circulo-compartir";
import { cerrarPlazos, leerPlazosCerrados } from "@/lib/mapa/plazos-cerrados";
import { horaDelServidor } from "@/lib/hora-servidor";
import { fraseDeMargen } from "@/lib/margen-ubicacion";
import { conexionLenta } from "@/lib/mapa/conexion";
import { altoDeCreditos } from "@/lib/mapa/creditos";
import {
  encuadreDeTodos,
  encuadreInicial,
  fijarEncuadre,
  MARGEN_AMPLIO_M,
  SIN_DATOS_ENCUADRE,
  zoomParaMargen,
  type AreaLibre,
  type Encuadre,
} from "@/lib/mapa/encuadre";
import { familiarPedido, olvidarFamiliar } from "@/lib/mapa/familiar";
import { conFiltro, filtrarAvisos, rangosDeFecha, type IdRango } from "@/lib/mapa/filtros";
import {
  comoAbreElMapa,
  guardarMemoriaMapa,
  leerMemoriaMapa,
  MAPA_NUEVO,
  ZOOM_DISTRITO,
} from "@/lib/mapa/memoria";
import {
  claveDeOrden,
  desdeTi,
  enCientos,
  ordenarAvisos,
  textoDeOrden,
  type OrdenLista,
  type Referencia,
} from "@/lib/mapa/orden";
import { paletaMapa } from "@/lib/mapa/paleta";
import { recorridoDesde } from "@/lib/mapa/recorrido";
import { enVisitaASismos, guardarVisita, marcarVisita, visitaAlEntrar } from "@/lib/mapa/sismos-pedidos";
import { AVISOS_POR_PARTE, SISMOS_POR_PARTE } from "@/lib/mapa/partes";
import { urlEstiloMapa } from "@/lib/mapa/estilo";
import { cargarMapLibre } from "@/lib/mapa/biblioteca";
import { abiertoDesdeElMapa, idDeEnlace } from "@/lib/mapa/enlace";
import { avisosDeEsquina, esquinaComun } from "@/lib/mapa/esquina";
import { precalentarEstilo } from "@/lib/mapa/precarga";
import { textoDeCambio, textoFalloMapa, textoSinAvisos } from "@/lib/mapa/textos";
import { soportaWebGL2 } from "@/lib/mapa/webgl";
import { useEnTerminos } from "@/components/consentimiento/useEnTerminos";
import { DetalleEnPanel, HojaDetalle } from "@/components/reportes/HojaDetalleBajoDemanda";
import { useEstilo } from "@/components/proveedores/EstiloProvider";
import { AvisoPerdido } from "./AvisoPerdido";
import { FiltroFecha } from "./FiltroFecha";
import { FranjaMapaLigero } from "./FranjaMapaLigero";
import { AvisoUbicacion } from "./AvisoUbicacion";
import { BotonTrafico } from "./BotonTrafico";
import { EstadoVacio } from "./EstadoVacio";
import { ListaDeEsquina } from "./ListaDeEsquina";
import { ListaPorPartes } from "./ListaPorPartes";
import type { ContactoEnMapa, PropsMapa } from "./tipos";
import { useAnclaAlGirar } from "./useAnclaAlGirar";
import { useApretado, useEscritorio, useMediaAltura } from "./useEscritorio";
import { useEnlaceDeAviso } from "./useEnlaceDeAviso";
import type { Coordenada, IdCategoria, Reporte } from "@/lib/tipos";
import { alRepetirPestana } from "@/lib/pestanas";
import { IGP_SIN_RESPUESTA, textoSinSismos } from "@/lib/sismos-oficiales";
import { leerZonaElegida } from "@/lib/zona-elegida";
import { coordenadaDeDistrito } from "@/lib/zonas";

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
 * «No pudimos cargar el mapa»: la lista no depende de él. No flota: su margen de arriba es
 * lo que ocupan los filtros (una fila de 44 px más sus espacios; dos con letra muy grande) y el
 * recuadro del mapa crece con ella (`data-fallo-mapa`), así cabe entera con letra grande (V2-047).
 * Lleva el 105, 116 y 106: sin mapa y sin red, llamar sigue funcionando.
 */
function TarjetaFalloMapa({
  fallos,
  probando,
  onReintentar,
  onVerAvisos = () => document.getElementById("lista-avisos")?.focus(),
}: {
  fallos: number;
  probando?: boolean;
  onReintentar: () => void;
  /** La lista no depende del mapa: el foco va a ella y la página baja hasta ahí. */
  onVerAvisos?: () => void;
}) {
  const sinConexion = useSinConexion();
  return (
    <div
      role="alert"
      data-fallo-mapa=""
      className="tarjeta relative z-[1100] mb-2 ml-3 mr-16 mt-[calc(44px+2rem)] space-y-2 self-center p-3 text-center max-[14rem]:mt-[calc(88px+3rem)]"
    >
      <p className="text-base font-semibold text-texto">No pudimos cargar el mapa</p>
      <p className="text-base leading-relaxed text-suave">
        {textoFalloMapa({ fallos, sinConexion })}
      </p>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <BotonReintento fallos={fallos} reintentar={onReintentar} probando={probando} />
        {/* Al lado de la lista no hace falta. */}
        <div className="lg:hidden apaisado:hidden">
          <Boton variante="secundario" onClick={onVerAvisos}>
            Ver los avisos
          </Boton>
        </div>
      </div>
      <p className="text-xs text-suave">Si estás en peligro, llama ahora.</p>
      <LlamarEmergencia />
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
    fallo: (_props, estado) => (
      <BotonReintento
        {...estado}
        textoReintentar="No pudimos cargar el buscador. Toca para reintentar."
        textoRecargar="El buscador sigue sin cargar. Toca para recargar la página."
        variante="secundario"
        className="w-full"
      />
    ),
  },
);
/** Es lo más caro de volver a dibujar de esta pantalla, y no cambia con los filtros. */
const Buscador = memo(BuscarDistrito);
const opcionesMapa = {
  cargando: CargandoMapa,
  fallo: (_props: unknown, { reintentar, fallos, probando }: FalloDeCarga) => (
    <TarjetaFalloMapa fallos={fallos} probando={probando} onReintentar={reintentar} />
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

/**
 * La fila de un aviso. Con `memo`, al filtrar solo se dibujan las que entran, y al abrir uno, la que se
 * marca y la que deja de estarlo. `minuto` no se lee: al cambiar la vuelve a dibujar, para que «hace 5 min»
 * no se quede viejo.
 */
const FilaAviso = memo(function FilaAviso({
  reporte,
  activo,
  apuntada,
  distancia,
  onAbrir,
}: {
  reporte: Reporte;
  activo: boolean;
  apuntada: boolean;
  distancia: string | undefined;
  onAbrir: (id: string) => void;
  minuto: number;
}) {
  return (
    <TarjetaReporte
      reporte={reporte}
      activo={activo}
      apuntada={apuntada}
      distancia={distancia}
      onClick={() => onAbrir(reporte.id)}
    />
  );
});

const RANGOS = rangosDeFecha(CONFIG.modoRegistro === "api");
/** Cuánto se acerca el mapa al aviso que se abre: donde los de su esquina ya no van en un grupo (`clusterMaxZoom`). */
const ZOOM_AVISO = 17;
/** Cuánto se queda el ratón en un punto antes de llevar la lista a su tarjeta: al cruzar el mapa no salta. */
const ESPERA_APUNTAR_MS = 120;

/**
 * En el teléfono va una cosa debajo de otra. Desde 1024 px, el mapa a la izquierda a todo el alto y a
 * la derecha un panel con el buscador, la lista y el detalle; desde 1440 el panel se ensancha.
 */
export function MapaReportes({ encabezado }: { encabezado: ReactNode }) {
  const escritorio = useEscritorio();
  const { reportes, cargando, errorRed, sinLista } = useApp();
  const { contactos } = useCirculo();
  // Al volver de otra pantalla, lo que se estaba mirando (ADR-145). Recién abierta la app no hay nada.
  const [visita] = useState(() => visitaAlEntrar(typeof window === "undefined" ? null : window.history.state));
  const [recordado] = useState(() => {
    const antes = leerMemoriaMapa() ?? MAPA_NUEVO;
    return visita ? enVisitaASismos(antes, visita) : antes;
  });
  /** Se llegó desde «Último sismo» de Inicio y todavía no se eligió una lista: esa no se recuerda. */
  const enVisita = useRef(visita !== null);
  const [filtro, setFiltro] = useState<IdCategoria | null>(recordado.filtro);
  const [rango, setRango] = useState<IdRango>(recordado.rango);
  const [seleccionado, setSeleccionado] = useState<string | null>(null);
  /** El aviso que pide la dirección, mientras llega la lista (ADR-150). */
  const [porAbrir, setPorAbrir] = useState<string | null>(null);
  /** El enlace pedía un aviso que ya no está. */
  const [perdido, setPerdido] = useState(false);
  /** La esquina cuyos avisos se muestran en una lista corta, sobre el mapa. */
  const [esquina, setEsquina] = useState<string | null>(null);
  /** El aviso de la fila que se señala con el ratón o el teclado: el mapa le pone un anillo. */
  const [senalado, setSenalado] = useState<string | null>(null);
  /** Al revés: el punto del mapa bajo el ratón. Su tarjeta se resalta y queda a la vista (ADR-151). */
  const [apuntado, setApuntado] = useState<string | null>(null);
  /** Qué lista se ve. Los sismos tienen la suya: debajo de los avisos no se llegaba (V2-056). */
  const [lista, setLista] = useState<"avisos" | "sismos">(recordado.lista);
  const elegirLista = (cual: "avisos" | "sismos") => {
    if (enVisita.current) marcarVisita(window.history, false);
    enVisita.current = false;
    setLista(cual);
  };
  const [orden, setOrden] = useState<OrdenLista>(recordado.orden);
  /** Desde dónde se ordena «cerca»: donde estaba la persona al pedirlo, o el distrito. No sigue al GPS. */
  const [referencia, setReferencia] = useState<Referencia | null>(recordado.referencia);
  // Sismos oficiales del IGP (ADR-042): visibles sin cuenta, con su mapa de intensidad.
  const sismos = useSismosOficiales();
  /** Ultimo encuadre que dejo el usuario. Se respeta al cerrar la hoja o cambiar filtro. */
  const [vista, setVista] = useState<Encuadre | null>(recordado.vista);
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
  const recuadro = useRef<HTMLDivElement>(null);
  const filtros = useRef<HTMLDivElement>(null);
  /** Lo que se ve del mapa bajo los filtros, sobre los créditos y entre los controles, en este momento (V2-107). */
  const medirLibre = useCallback((): AreaLibre | null => {
    const caja = recuadro.current;
    if (!caja) return null;
    return {
      // La columna de controles, a la derecha; a la izquierda, lo mismo, porque el encuadre va centrado.
      ancho: caja.clientWidth - 2 * 44,
      alto: caja.clientHeight - (filtros.current?.offsetHeight ?? 0) - altoDeCreditos(caja),
    };
  }, []);
  /** El lado menor de lo que se ve del mapa: ahí tiene que entrar el círculo de una ubicación aproximada. */
  const ladoLibre = useCallback((): number => {
    const caja = filtros.current?.parentElement;
    return caja ? Math.min(caja.clientWidth, caja.clientHeight - filtros.current!.offsetHeight - altoDeCreditos(caja)) : 200;
  }, []);
  /** El mapa avisa que ya no queda ningún aviso a la vista (se arrastró lejos o se acercó demasiado). */
  const [nadaAqui, setNadaAqui] = useState(false);
  /** Hay un familiar donde van las pastillas: no se dibuja ninguna encima de su punto. */
  const [familiarAbajo, setFamiliarAbajo] = useState(false);
  const alVerElMapa = useCallback((sinAvisos: boolean, abajo: boolean) => {
    setNadaAqui(sinAvisos);
    setFamiliarAbajo(abajo);
  }, []);
  const abrirMapaCompleto = () => {
    // El botón desaparece al tocarlo: el foco pasa al mapa que se pidió (V2-084).
    recuadro.current?.focus({ preventScroll: true });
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
  /** Ya la pidió aquí: si está bloqueada, o la rechaza ahora, se explica cómo activarla (V1-002). */
  const [ayudaBloqueo, setAyudaBloqueo] = useState(false);
  // La ubicacion viene del proveedor compartido: se mantiene al cambiar de pestana y
  // no depende de estar logueado (ADR-023).
  const {
    coordenada: posicionUsuario,
    precisionM,
    estado: estadoUbicacion,
    solicitar,
    sinLecturaDesde,
  } = useUbicacion();
  const margenAmplioM = precisionM !== null && precisionM > MARGEN_AMPLIO_M ? precisionM : null;
  /** El GPS se cortó o se quitó el permiso: el punto se queda, y se dice que es el último (V2-122). */
  const ultimaConocida = posicionUsuario !== null && sinLecturaDesde !== null;

  const { visibles, totales } = useMemo(
    () => filtrarAvisos(reportes, { categoria: filtro, rango }, Date.now()),
    [filtro, rango, reportes],
  );
  /** El mapa recibe `visibles`, que no cambia de orden: así no se vuelve a dibujar. */
  const enOrden = useMemo(
    () => ordenarAvisos(visibles, orden === "cerca" ? referencia : null).map((a) => ({ id: a.reporte.id, ...a })),
    [orden, referencia, visibles],
  );
  /** Mientras la lista no llega, o si nunca llegó, un 0 sería mentira (R-48). */
  const conteo = (n: number) => (cargando || sinLista ? undefined : n);
  const listaLeida = !cargando && !sinLista;
  // El filtro elegido se fue con su último aviso: sin esto la lista quedaría vacía y sin nada marcado.
  if (filtro && !conFiltro(filtro, totales, { elegido: filtro, listaLeida })) setFiltro(null);

  // Si el aviso abierto deja de llegar (se ocultó con esta denuncia, V2-082), la ficha sigue con su
  // última copia hasta que la persona la cierre: ahí se dice qué pasó.
  const [copia, setCopia] = useState<Reporte | null>(null);
  const vivo = useMemo(
    () => reportes.find((r) => r.id === seleccionado) ?? null,
    [reportes, seleccionado],
  );
  if (vivo && vivo !== copia) setCopia(vivo);
  const detalle = vivo ?? (copia?.id === seleccionado ? copia : null);

  /** Cierra el que se estaba viendo: si un borrado termina con otro aviso ya abierto, ese se queda. */
  const cerrarDetalle = () => setSeleccionado((actual) => (actual === detalle?.id ? null : actual));
  /** En escritorio el detalle tapa la lista: sigue ahí, con su desplazamiento, pero no se puede tocar. */
  const tapado = escritorio && detalle !== null;
  // Echado y con letra grande la ficha no cabe en la columna: tapa también el mapa, que deja de recibir el foco.
  const apretado = useApretado();
  const mapaTapado = apretado && detalle !== null;
  /** El último que se abrió: su fila sigue marcada al cerrarlo, para saber cuál se estaba viendo. */
  const marcado = seleccionado ?? copia?.id ?? null;

  /** Otra lista u otro filtro empiezan arriba: el panel de escritorio conservaba el desplazamiento. */
  const cajaLista = useRef<HTMLDivElement>(null);
  const desde = orden === "cerca" ? referencia : null;
  /** Dónde estaba la página al subir la hoja a media altura; `null` sin ella. La devuelve la hoja al cerrarse. */
  const paginaPrevia = useRef<number | null>(null);
  const queLista = `${filtro}-${lista}-${rango}-${claveDeOrden(desde)}`;
  const listaPrevia = useRef(queLista);
  useLayoutEffect(() => {
    if (listaPrevia.current === queLista) return;
    listaPrevia.current = queLista;
    cajaLista.current?.scrollTo(0, 0);
  }, [queLista]);

  /** Lo que se le dice al lector de pantalla cuando la persona cambia la lista; lo que llega solo no interrumpe. */
  const [anuncio, setAnuncio] = useState("");
  const loElegido = `${filtro}-${lista}-${rango}`;
  const elegidoPrevio = useRef(loElegido);
  const cuantosHay = lista === "avisos" ? conteo(visibles.length) : sismos.cargando ? undefined : sismos.sismos.length;
  useEffect(() => {
    if (elegidoPrevio.current === loElegido) return;
    elegidoPrevio.current = loElegido;
    setAnuncio(
      cuantosHay === undefined
        ? ""
        : textoDeCambio(cuantosHay, {
            lista,
            tipo: filtro ? obtenerCategoria(filtro).nombre : undefined,
            periodo: rango === "todo" ? undefined : RANGOS.find((r) => r.id === rango)?.nombre,
          }),
    );
  }, [cuantosHay, filtro, lista, loElegido, rango]);

  /** Cuántas filas se ven de cada lista. */
  const filas = useRef({ ...recordado.filas });
  const alCambiarFilas = useMemo(
    () => ({
      avisos: (n: number) => void (filas.current.avisos = n),
      sismos: (n: number) => void (filas.current.sismos = n),
    }),
    [],
  );
  const alEntrar = useRef(posicionUsuario && desdeTi(posicionUsuario, precisionM));
  /** El familiar de «Ver en el mapa», con su ubicación de ahora; si ya no vale, el Mapa abre como siempre. */
  const pedidoAlEntrar = familiarPedido();
  const familiar = useRef(
    contactos.find((c) => c.id === pedidoAlEntrar && conUbicacionVigente(c, horaDelServidor())) ?? null,
  );
  /** El encuadre con el que se abrió para verlo: mientras siga puesto, nada flota encima de su punto. */
  const vistaDeFamiliar = useRef<Encuadre | null>(null);
  useEffect(() => {
    olvidarFamiliar();
    if (familiar.current) setAnuncio(`El mapa muestra dónde está ${familiar.current.nombre}.`);
  }, []);
  useLayoutEffect(() => {
    // Quien ya eligió su distrito en Inicio abre el mapa ahí; el botón redondo lleva a su ubicación.
    // Salvo si se llega con el enlace de un aviso (también tras publicar): puede estar en otro distrito.
    const pedido = idDeEnlace(window.location.search);
    setPorAbrir(pedido);
    const conEnlace = pedido !== null && !abiertoDesdeElMapa(window.history.state);
    const distrito = leerZonaElegida();
    const centroDistrito = distrito ? coordenadaDeDistrito(distrito) : null;
    const yo = alEntrar.current;
    const quien = familiar.current;
    const abre = comoAbreElMapa(leerMemoriaMapa(), {
      conEnlace,
      distrito,
      centroDistrito,
      yo,
      familiar: quien?.coordenada
        ? {
            centro: quien.coordenada,
            zoom: zoomParaMargen(quien.precisionM ?? null, quien.coordenada.lat, ladoLibre()),
          }
        : null,
    });
    guardarMemoriaMapa(abre);
    if (quien) vistaDeFamiliar.current = abre.vista;
    setVista(abre.vista);
    setFiltro(abre.filtro);
    setRango(abre.rango);
    if (conEnlace) enVisita.current = false;
    const seVe = visita && enVisita.current ? enVisitaASismos(abre, visita) : abre;
    if (enVisita.current) marcarVisita(window.history, true);
    setLista(seVe.lista);
    setOrden(abre.orden);
    setReferencia(abre.referencia);

    const panel = cajaLista.current;
    const cuantas = filas.current;
    // En el siguiente cuadro, antes de que se vea: al cambiar de pantalla la app sube la página.
    const cuadro = requestAnimationFrame(() => {
      // Con letra grande el mapa queda bajo la barra: se sube lo justo para ver a quien se pidió.
      if (quien) recuadro.current?.scrollIntoView({ block: "nearest", behavior: "instant" });
      const d = seVe.desplazamiento;
      // Con un aviso por abrir, la página va al mapa.
      if (d.pagina > 0 && pedido === null) window.scrollTo({ top: d.pagina, behavior: "instant" });
      if (d.panel > 0) panel?.scrollTo({ top: d.panel, behavior: "instant" });
    });
    return () => {
      cancelAnimationFrame(cuadro);
      // Aquí la pantalla todavía está puesta: es el último momento en que se puede medir.
      const queda = {
        filas: { ...cuantas },
        desplazamiento: { pagina: window.scrollY, panel: panel?.scrollTop ?? 0 },
      };
      if (enVisita.current) guardarVisita(queda);
      else guardarMemoriaMapa(queda);
    };
  }, [ladoLibre, visita]);
  // En escritorio, al cerrar el detalle la lista vuelve con esa fila a la vista: pudo abrirse desde el
  // mapa. En el teléfono no: la persona sigue mirando el mapa y la página no se mueve sola.
  useLayoutEffect(() => {
    if (tapado || !escritorio || !marcado) return;
    cajaLista.current?.querySelector(`[data-fila="${CSS.escape(marcado)}"]`)?.scrollIntoView({ block: "nearest" });
  }, [escritorio, marcado, tapado]);

  const esperaApuntar = useRef<number | undefined>(undefined);
  const apuntar = useCallback((id: string | null) => {
    window.clearTimeout(esperaApuntar.current);
    if (id === null) setApuntado(null);
    // Un toque también manda eventos de ratón: con el dedo no se apunta, se abre.
    else if (window.matchMedia("(hover: hover)").matches) {
      esperaApuntar.current = window.setTimeout(() => setApuntado(id), ESPERA_APUNTAR_MS);
    }
  }, []);
  useEffect(() => () => window.clearTimeout(esperaApuntar.current), []);
  const mueve = useMovimiento();
  /** Solo con la lista al lado del mapa: debajo, la página se movería sola. */
  const enLista = escritorio && !tapado ? apuntado : null;
  useLayoutEffect(() => {
    if (enLista === null) return;
    cajaLista.current
      ?.querySelector(`[data-fila="${CSS.escape(enLista)}"]`)
      ?.scrollIntoView({ block: "nearest", behavior: mueve ? "smooth" : "instant" });
  }, [enLista, mueve]);

  const recienAbierto = useRef(true);
  useEffect(() => {
    // La primera vez los valores aún son los de antes de decidir cómo abre: guardarlos lo borraría.
    if (recienAbierto.current) recienAbierto.current = false;
    else guardarMemoriaMapa({ filtro, rango, orden, referencia, vista, ...(enVisita.current ? {} : { lista }) });
  }, [filtro, lista, orden, rango, referencia, vista]);

  // Contactos que estan compartiendo ubicacion, con su radio de aviso.
  const contactosEnMapa = useMemo<ContactoEnMapa[]>(() => {
    const ahora = horaDelServidor();
    return contactos.flatMap((contacto) => {
      if (ahora === null || estadoDeContacto(contacto, ahora) !== "en_linea" || !contacto.coordenada) return [];
      const cercano = reporteMasCercano(contacto, reportes, ahora);
      return [
        {
          id: contacto.id,
          nombre: contacto.nombre,
          coordenada: contacto.coordenada,
          enRiesgo: cercano !== null && cercano.distanciaM <= contacto.radioAvisoM,
          radioAvisoM: contacto.radioAvisoM,
          margenM: fraseDeMargen(contacto.precisionM) === null ? null : (contacto.precisionM ?? null),
        },
      ];
    });
  }, [contactos, reportes]);
  const [plazosCerrados, setPlazosCerrados] = useState(() => leerPlazosCerrados());
  const sinPunto = plazosRecienTerminados(contactos, horaDelServidor(), plazosCerrados);
  // Con dos frases, la segunda sube donde estaba la primera: el doble toque no la cierra.
  useSinToqueRepetido(plazosCerrados);
  const cerrarFrase = (boton: HTMLButtonElement, claves: readonly string[]) => {
    // El botón se va al tocarlo: el foco pasa al de la otra frase o, si no queda, al mapa (V2-084).
    const otro = [...(boton.closest("[role=status]")?.querySelectorAll("button") ?? [])].find((b) => b !== boton);
    (otro ?? recuadro.current)?.focus({ preventScroll: true });
    setPlazosCerrados(cerrarPlazos(plazosCerrados, claves, horaDelServidor() ?? 0));
  };

  // Antes de que la persona mueva el mapa: lo que muestra a la vez los avisos de la red (todos,
  // no los filtrados: filtrar no debe cambiar de distrito) y su ubicación.
  const [datosEncuadre, setDatosEncuadre] = useState(SIN_DATOS_ENCUADRE);
  /** El área libre se mide al entrar, y otra vez si se pide el primer encuadre. */
  const [libre, setLibre] = useState<AreaLibre | null>(null);
  useEffect(() => {
    setDatosEncuadre((previo) => fijarEncuadre(previo, { usuario: posicionUsuario, avisos: reportes }));
  }, [posicionUsuario, reportes]);
  useLayoutEffect(() => {
    const caja = recuadro.current;
    if (!caja || caja.clientWidth > 0 || typeof ResizeObserver === "undefined") return setLibre(medirLibre());
    // Se entró con la pantalla de los términos delante: el mapa mide 0×0, y se mide cuando aparece.
    const alAparecer = new ResizeObserver(() => {
      if (caja.clientWidth === 0) return;
      alAparecer.disconnect();
      setLibre(medirLibre());
    });
    alAparecer.observe(caja);
    return () => alAparecer.disconnect();
  }, [medirLibre]);
  const inicial = useMemo(
    () => encuadreInicial(datosEncuadre.usuario, datosEncuadre.avisos, libre),
    [datosEncuadre, libre],
  );

  // Abrir un aviso pone aquí el suyo (`abrirAviso`); si ya se veía, el mapa devuelve la vista que había.
  const { centro, zoom } = vista ?? inicial;

  /** Lo que dice el buscador: el distrito buscado, mientras el mapa no haya ido a «Mi ubicación» (V2-110). */
  const [buscado, setBuscado] = useState<string | null>(null);
  const olvidarBuscado = useCallback(() => setBuscado(null), []);
  /** Pidió ver su ubicación y todavía no se conoce: el mapa va a ella en cuanto llegue. */
  const pendiente = useRef(false);
  const irAMi = useCallback((punto: Coordenada) => {
    setVista({ centro: punto, zoom: zoomParaMargen(precisionM, punto.lat, ladoLibre()) });
    setReferencia(desdeTi(punto, precisionM));
    setOrden("cerca");
    setBuscado(null);
  }, [ladoLibre, precisionM]);
  const ubicarme = () => {
    // Si ya se conoce la posicion, centrar. Si no, pedir el permiso — que exige
    // este gesto del usuario para que el navegador no lo bloquee de entrada.
    setIntento((n) => n + 1);
    setSeleccionado(null);
    setPorAbrir(null);
    setEsquina(null);
    if (posicionUsuario) {
      irAMi(posicionUsuario);
      // La última conocida se muestra ya, y además se vuelve a pedir: el permiso pudo quitarse (V2-139).
      if (!ultimaConocida) return;
    }
    pendiente.current = true;
    solicitar();
    setAyudaBloqueo(true);
  };
  /** Se explica a quien la pidió, no a quien solo entró a mirar. */
  const problemaUbicacion =
    ayudaBloqueo && estadoUbicacion === "denegada" && (!posicionUsuario || ultimaConocida)
      ? "bloqueada"
      : ayudaBloqueo && estadoUbicacion === "error" && !posicionUsuario
        ? "sin_lectura"
        : null;
  const [avisoNoCabe, setAvisoNoCabe] = useState(false);
  if (avisoNoCabe && !problemaUbicacion) setAvisoNoCabe(false);
  const avisoDebajo = falloBase || avisoNoCabe;
  useAnclaAlGirar(cajaLista, paginaPrevia, avisoDebajo && problemaUbicacion !== null);
  const avisoUbicacion = problemaUbicacion ? (
    <AvisoUbicacion
      problema={problemaUbicacion}
      suelto={avisoDebajo}
      onNoCabe={() => setAvisoNoCabe(true)}
      onReintentar={() => {
        recuadro.current?.focus({ preventScroll: true });
        ubicarme();
      }}
      onCerrar={() => {
        recuadro.current?.focus({ preventScroll: true });
        setAyudaBloqueo(false);
      }}
    />
  ) : null;
  useEffect(() => {
    // Si ya está en la última conocida, una lectura que llegue mucho después no mueve el mapa.
    if (estadoUbicacion === "denegada" || (estadoUbicacion === "error" && posicionUsuario)) pendiente.current = false;
    if (!posicionUsuario || ultimaConocida) return;
    // Con lectura al día, la ayuda de un pedido anterior no sale sola si después se quita el permiso.
    setAyudaBloqueo(false);
    if (!pendiente.current) return;
    pendiente.current = false;
    setSeleccionado(null);
    setIntento((n) => n + 1);
    irAMi(posicionUsuario);
  }, [estadoUbicacion, irAMi, posicionUsuario, ultimaConocida]);
  /** Abrir un aviso, buscar un distrito o mover el mapa a mano deja atrás ese pedido. */
  const losReportes = useRef(reportes);
  losReportes.current = reportes;
  const abrirAviso = useCallback((id: string) => {
    pendiente.current = false;
    setSeleccionado(id);
    setPorAbrir(null);
    setPerdido(false);
    setEsquina(null);
    setSenalado(null);
    apuntar(null);
    // Al cerrarlo, el mapa se queda donde está el aviso, que sigue marcado (ADR-145).
    const aviso = losReportes.current.find((r) => r.id === id);
    if (aviso) setVista({ centro: aviso.coordenada, zoom: ZOOM_AVISO });
  }, [apuntar]);
  // En el teléfono la ficha sube a media altura y el mapa queda encima: si se abrió desde la lista, la página sube
  // hasta él y al cerrar vuelve a donde estaba (ADR-151). Antes que la cámara, que mide dónde quedó el mapa.
  const cabeMedia = useMediaAltura();
  const aMedias = cabeMedia && !escritorio && !falloBase;
  // Con los Términos encima el mapa no se ve ni mide nada: se sube al aceptar, con la hoja.
  const enTerminos = useEnTerminos();
  const estabaAbierta = useRef(false);
  useLayoutEffect(() => {
    const abierta = aMedias && seleccionado !== null && !enTerminos;
    if (abierta && !estabaAbierta.current) {
      paginaPrevia.current = window.scrollY;
      recuadro.current?.scrollIntoView({ block: "start", behavior: "instant" });
    } else if (!aMedias) paginaPrevia.current = null;
    estabaAbierta.current = abierta;
  }, [aMedias, enTerminos, seleccionado]);
  const recorrido = useMemo(() => recorridoDesde(enOrden.map((a) => a.id), seleccionado), [enOrden, seleccionado]);

  // El aviso abierto y la dirección van juntos: «Atrás» lo cierra y «Adelante» lo vuelve a abrir (ADR-150).
  useEnlaceDeAviso(porAbrir ?? seleccionado, (id) => {
    if (id !== null && id === seleccionado) return;
    if (id === null) setSeleccionado(null);
    setPorAbrir(id);
  });
  useEffect(() => {
    if (porAbrir === null) return;
    const aviso = reportes.find((r) => r.id === porAbrir);
    if (aviso) {
      // Con un filtro que lo esconde, al cerrarlo no quedaría ni en el mapa ni en la lista.
      if (filtrarAvisos([aviso], { categoria: filtro, rango }, Date.now()).visibles.length === 0) {
        setFiltro(null);
        setRango("todo");
      }
      abrirAviso(porAbrir);
    } else if (!cargando && !sinLista) {
      // Sin lista no se sabe si está: se sigue esperando, y el error de la red ya se dice.
      setPorAbrir(null);
      setPerdido(true);
    }
  }, [abrirAviso, cargando, filtro, porAbrir, rango, reportes, sinLista]);

  const enEsquina = useMemo(() => avisosDeEsquina(visibles, esquina), [esquina, visibles]);
  /** Un grupo de una sola esquina no se separa acercándose: se muestran sus avisos. */
  const abrirGrupo = (ids: string[]) => {
    const comun = esquinaComun(visibles, ids);
    if (comun === null) return false;
    // Van en el mismo sitio.
    setAyudaBloqueo(false);
    setEsquina(comun);
    return true;
  };
  const cerrarEsquina = useCallback(() => {
    recuadro.current?.focus({ preventScroll: true });
    setEsquina(null);
  }, []);

  /** El buscador lleva el mapa al distrito elegido, con el mismo vuelo que «Mi ubicación». */
  const irADistrito = useCallback((distrito: string, centroDistrito: Coordenada) => {
    pendiente.current = false;
    setIntento((n) => n + 1);
    setSeleccionado(null);
    setPorAbrir(null);
    setEsquina(null);
    setBuscado(distrito);
    setVista({ centro: centroDistrito, zoom: ZOOM_DISTRITO });
    setReferencia({ de: "distrito", nombre: distrito });
    setOrden("cerca");
  }, []);

  /** «Ver todos»: el mapa va a donde entran todos los avisos de la lista. */
  const verTodos = () => {
    const area = medirLibre();
    const destino = area && encuadreDeTodos(visibles, area);
    if (!destino) return;
    pendiente.current = false;
    setNadaAqui(false);
    setVista(destino);
    setIntento((n) => n + 1);
    // El botón se va al tocarlo: el foco pasa al mapa (V2-084).
    recuadro.current?.focus({ preventScroll: true });
  };
  /** Con la hoja a media altura, las pastillas de abajo no se pueden tocar y rozaban el punto del aviso. */
  const mirandoFamiliar = vista !== null && vista === vistaDeFamiliar.current;
  const conPastillas = !(aMedias && detalle) && !mirandoFamiliar;
  const mostrarVerTodos =
    nadaAqui && !mirandoFamiliar && !familiarAbajo && !detalle && !falloBase && !avisoUbicacion && !cargando && visibles.length > 0;

  /** Tocar «Mapa» estando en Mapa: sube al inicio y vuelve al primer encuadre. Los filtros se quedan. */
  const alPrincipio = useRef(() => {});
  alPrincipio.current = () => {
    const distrito = leerZonaElegida();
    const centroDistrito = distrito ? coordenadaDeDistrito(distrito) : null;
    pendiente.current = false;
    setSeleccionado(null);
    setPorAbrir(null);
    setEsquina(null);
    setBuscado(null);
    setDatosEncuadre({ usuario: posicionUsuario, avisos: reportes });
    setLibre(medirLibre());
    setVista(comoAbreElMapa(null, { conEnlace: false, distrito, centroDistrito, yo: null }).vista);
    setIntento((n) => n + 1);
    window.scrollTo({ top: 0, behavior: "instant" });
    cajaLista.current?.scrollTo(0, 0);
  };
  useEffect(() => alRepetirPestana("/mapa", () => alPrincipio.current()), []);

  const esLigeroPorRed = ligeroPorRed && motor === "leaflet";

  return (
    <div
      data-pantalla-ancha=""
      className="flex flex-col lg:grid lg:h-dvh lg:min-h-[480px] lg:overflow-x-clip lg:grid-cols-[minmax(0,1fr)_22rem] lg:grid-rows-[auto_minmax(0,1fr)] min-[90rem]:grid-cols-[minmax(0,1fr)_28rem] apaisado:grid apaisado:grid-cols-[minmax(0,1fr)_max(248px,min(22rem,36%),min(14rem,50%))] apaisado:grid-rows-[auto_minmax(0,1fr)]"
    >
      <div
        inert={tapado}
        className="lg:col-start-2 lg:row-start-1 apaisado:col-start-2 apaisado:row-start-1 apaisado:[&_header]:pt-3 apaisado:[&_header_p]:hidden apaisado:[&_header_*]:whitespace-normal"
      >
        {encabezado}
        <div className="px-4 pb-3">
          <Buscador elegido={buscado} onElegir={irADistrito} onBorrar={olvidarBuscado} />
        </div>
        {/* Echado y con letra grande, debajo del mapa lo dejaba sin alto (ADR-147). Aquí, el botón va primero: así queda a la vista. */}
        {esLigeroPorRed ? (
          <FranjaMapaLigero onAbrir={abrirMapaCompleto} className="hidden apretado:flex [&>button]:order-first" />
        ) : null}
        {perdido ? (
          <AvisoPerdido
            modoApi={CONFIG.modoRegistro === "api"}
            onCerrar={() => {
              recuadro.current?.focus({ preventScroll: true });
              setPerdido(false);
            }}
          />
        ) : null}
        {/* Lo mismo que dice su ficha (V2-161). Corto: con letra grande, más renglones sacarían al familiar de la vista. */}
        {contactosEnMapa.map((c) =>
          c.margenM === null ? null : (
            <p key={c.id} className="px-4 pb-3 text-base leading-relaxed text-ambar">
              La ubicación de {c.nombre} {fraseDeMargen(c.margenM)}.
            </p>
          ),
        )}
        {/* Su punto se fue: se dice por qué, sin decir dónde estaba. La caja está siempre, para que se anuncie. */}
        <div role="status">
          {sinPunto.map(({ nombre, claves }) => (
            // La X flota: con letra grande solo angosta el primer renglón y la frase no crece.
            <p key={nombre} className="flow-root px-4 pb-3 text-base leading-relaxed text-suave">
              <button
                type="button"
                aria-label={`Cerrar el aviso de ${nombre}`}
                onClick={(e) => cerrarFrase(e.currentTarget, claves)}
                className="toque float-right -mr-2 -mt-[calc((44px-1lh)/2)] ml-1 grid place-items-center rounded-xl text-tenue hover:text-texto"
              >
                <Icono nombre="cerrar" className="h-5 w-5" />
              </button>
              {textoPlazoEnElMapa(nombre)}
            </p>
          ))}
        </div>
        {/* El mapa se dibuja en un canvas: los avisos, completos, están en la lista (V2-014). */}
        <a
          href="#lista-avisos"
          onClick={(e) => {
            e.preventDefault();
            elegirLista("avisos");
            document.getElementById("lista-avisos")?.focus();
          }}
          className="sr-only focus:not-sr-only focus:mx-4 focus:mb-2 focus:flex focus:min-h-11 focus:items-center focus:rounded-xl focus:bg-superficie-alta focus:px-4 focus:text-sm focus:font-semibold focus:text-texto"
        >
          Ir a la lista de avisos
        </a>
      </div>
      {/* Echado, el mapa se queda a la vista y la página es la que baja la lista (ADR-147). */}
      <div inert={mapaTapado} className="flex min-h-0 flex-col lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:border-r lg:border-borde apaisado:sticky apaisado:top-0 apaisado:col-start-1 apaisado:row-span-2 apaisado:row-start-1 apaisado:h-dvh apaisado:self-start apaisado:border-r apaisado:border-borde">
        {/*
          `isolate` es importante y no es decorativo: Leaflet usa z-index hasta 1000 en sus
          propios controles y su contenedor NO crea contexto de apilamiento, asi que sin esto
          compiten en el mismo plano que la barra de pestanas (z-50), la hoja de detalle
          (z-60) y la bienvenida (z-100) — cualquiera de ellas podria quedar por debajo del
          mapa. Aislando aqui, todo lo de Leaflet queda encerrado en esta caja.
  
          `min-h` evita que en horizontal el mapa se quede en ~170 px, donde los chips de
          arriba y los botones de abajo se lo comen entero. De pie, además, suma lo que ocupan con
          letra grande: los filtros (la fecha baja a una segunda fila), los controles en fila y el botón de ubicación (V2-087).
        */}
        <div
          ref={recuadro}
          tabIndex={-1}
          role="region"
          aria-label="Mapa de avisos. Los avisos también están en la lista."
          className="recuadro-mapa relative isolate h-[50dvh] min-h-[200px] [@media(min-height:501px)]:min-h-[calc(3.875rem+2*max(44px,1rem+18px)+96px)] w-full overflow-hidden border-b border-borde md:h-[58dvh] lg:h-auto lg:flex-1 lg:border-b-0 apaisado:h-auto apaisado:min-h-0! apaisado:flex-1 apaisado:border-b-0"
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
                marcado,
                senalado: lista === "avisos" ? senalado : null,
                filtros,
                posicionUsuario,
                contactos: contactosEnMapa,
                precisionUsuarioM: precisionM,
                intento,
                onMover: (c: Coordenada, z: number, porUsuario?: boolean) => {
                  // Un vuelo o salto de la propia pantalla no cuenta como «la persona movió el mapa».
                  if (porUsuario !== false) setVista({ centro: c, zoom: z });
                  if (porUsuario === true) setEsquina(null);
                  if (porUsuario === true) pendiente.current = false;
                },
                onSeleccionar: abrirAviso,
                onGrupo: abrirGrupo,
                onApuntar: apuntar,
                onVista: alVerElMapa,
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
              onVerAvisos={() => {
                elegirLista("avisos");
                // La lista es más alta que la pantalla: sin esto el foco la deja a la mitad (V2-115).
                const lista = document.getElementById("lista-avisos");
                lista?.focus({ preventScroll: true });
                lista?.scrollIntoView({ block: "start" });
              }}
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
          <div className="[container-type:size] pointer-events-none absolute inset-0 z-[1100] grid grid-cols-[minmax(0,1fr)] grid-rows-[auto_minmax(0,1fr)] has-aria-expanded:z-[1120]">
            <FiltroFecha
              rangos={RANGOS}
              rango={rango}
              onCambio={setRango}
              onAbrir={() => setEsquina(null)}
              fila={(fecha) => (
                // Con letra muy grande la fecha baja de renglón: al lado no dejaría leer ni un tipo.
                <div
                  ref={filtros}
                  className="flex shrink-0 items-start gap-2 px-3 py-3 @max-[14rem]:flex-col [@media(max-height:500px)]:@min-[14rem]:py-2"
                >
                  <GrupoChips<IdCategoria | "todo">
                    etiqueta="Qué se muestra"
                    opciones={[
                      { valor: "todo", texto: "Todo", cuenta: conteo(totales.todo) },
                      ...CATEGORIAS.filter((c) => conFiltro(c.id, totales, { elegido: filtro, listaLeida })).map((c) => ({
                        valor: c.id,
                        texto: c.id === "sismo_sentido" ? "Sismos" : nombreCorto(c),
                        cuenta: conteo(totales[c.id]),
                        nombre: c.id === "sismo_sentido" ? "Sismos sentidos por vecinos" : undefined,
                        categoria: { color: c.color, icono: c.icono },
                      })),
                    ]}
                    valor={filtro ?? "todo"}
                    onCambio={(v) => setFiltro(v === "todo" ? null : v)}
                    alQuitar={() => setFiltro(null)}
                    visto
                    desplaza
                    className="pointer-events-auto"
                  />
                  {fecha}
                </div>
              )}
            />

            {/*
              Las pastillas comparten el sitio que dejan los filtros. Van abajo, sobre los créditos (`after`); si no
              hay alto, ese espacio se encoge y bajan: nunca suben hasta los filtros, sea cual sea la letra.
            */}
            <div
              data-pastillas=""
              className="col-start-1 row-start-2 mx-3 -mt-2 flex min-h-0 flex-col items-start justify-end after:shrink after:basis-12 after:content-[''] max-[359px]:after:basis-[96px] apretado:after:basis-[calc(max(2.25rem,76px)+52px)]"
            >
              {/* La caja está siempre: así se anuncia. Su ancho deja libres los 160 px del zoom y la brújula (V2-114). */}
              <div
                role="status"
                data-pastillas=""
                className="max-w-[calc(100%-160px)] shrink-0 @max-[14rem]:max-w-[calc(100%-0.5rem-60px)] apretado:max-w-[calc(100%-0.5rem-60px)]"
              >
                {mostrarVerTodos ? (
                  <button
                    type="button"
                    data-pastilla=""
                    onClick={verTodos}
                    className="toque pointer-events-auto rounded-[22px] border border-tenue bg-superficie px-[14px] py-[8px] text-center text-sm leading-tight text-texto shadow-lg @max-[14rem]:px-[10px]"
                  >
                    {/* En pantallas angostas o con letra grande la frase entera tapaba el zoom: queda para el lector de pantalla. */}
                    <span className="max-[359px]:sr-only @max-[14rem]:sr-only apretado:sr-only">No hay avisos aquí · </span>
                    <span className="font-semibold whitespace-nowrap underline">Ver todos</span>
                  </button>
                ) : null}
              </div>

              {!mostrarVerTodos && conPastillas && !familiarAbajo && posicionUsuario && (ultimaConocida || margenAmplioM !== null) ? (
                // De pie, con el mapa (no la pantalla) bajo para la letra, no cabe sin tapar el zoom o la «i»: queda para
                // el lector de pantalla.
                <p
                  data-pastilla=""
                  className="chip-ubicacion [@media(orientation:portrait)]:[@container(max-height:8.75rem)]:sr-only max-w-[calc(100%-1rem-136px)] shrink-0 rounded-[22px] border border-borde bg-superficie px-3.5 py-1.5 text-center text-xs font-medium leading-tight text-suave shadow-lg @max-[14rem]:max-w-[calc(100%-0.5rem-60px)] @max-[14rem]:px-[10px]"
                >
                  {ultimaConocida ? "Última ubicación conocida" : "Ubicación aproximada"}
                  {margenAmplioM !== null ? (
                    // Con letra muy grande queda «Ubicación aproximada 900 m», o sin la medida en el mapa más angosto:
                    // entera llegaba a los filtros o al zoom. El lector de pantalla la lee completa.
                    <>
                      <span className="@max-[16rem]:sr-only">: puede fallar por unos</span>{" "}
                      <span className="whitespace-nowrap @max-[10rem]:sr-only">{enCientos(margenAmplioM)}</span>
                    </>
                  ) : null}
                </p>
              ) : null}

              {!mostrarVerTodos && conPastillas && !familiarAbajo && !posicionUsuario && !avisoUbicacion && estadoUbicacion !== "no_soportada" ? (
                <button
                  type="button"
                  data-pastilla=""
                  onClick={ubicarme}
                  className="chip-ubicacion toque pointer-events-auto flex max-w-[calc(100%-1rem-136px)] shrink-0 items-center gap-2 rounded-[22px] border border-borde bg-superficie px-[clamp(8px,calc(20px-0.375rem),14px)] py-1.5 text-center text-xs font-medium leading-tight wrap-anywhere text-suave shadow-lg backdrop-blur"
                >
                  {estadoUbicacion === "denegada"
                    ? "Ubicación bloqueada"
                    : estadoUbicacion === "buscando"
                      ? "Buscando…"
                      : "Ver mi ubicación"}
                </button>
              ) : null}
            </div>
          </div>

          <button
            type="button"
            onClick={ubicarme}
            disabled={estadoUbicacion === "buscando"}
            aria-label={
              posicionUsuario
                ? ultimaConocida
                  ? "Centrar en mi última ubicación conocida y volver a buscarla"
                  : "Centrar en mi ubicación"
                : estadoUbicacion === "denegada"
                  ? "Mostrar mi ubicación. Está bloqueada"
                  : "Mostrar mi ubicación"
            }
            className={`toque absolute bottom-9 right-3 z-[1100] grid place-items-center rounded-full border shadow-lg backdrop-blur transition ${
              posicionUsuario
                ? "chip-info border-info text-info"
                : "border-borde bg-superficie text-suave"
            }`}
          >
            <Icono
              nombre="ubicacion"
              className={`h-5 w-5 ${estadoUbicacion === "buscando" ? "motion-safe:animate-pulse" : ""}`}
            />
          </button>

          {!avisoDebajo ? avisoUbicacion : null}

          {esquina !== null && enEsquina.length > 0 && !avisoUbicacion ? (
            <ListaDeEsquina clave={esquina} avisos={enEsquina} onAbrir={abrirAviso} onCerrar={cerrarEsquina} />
          ) : null}
        </div>

        {esLigeroPorRed ? <FranjaMapaLigero onAbrir={abrirMapaCompleto} className="flex apretado:hidden" /> : null}
      </div>

      <div inert={tapado} className="flex min-h-0 flex-col lg:col-start-2 lg:row-start-2 apaisado:col-start-2 apaisado:row-start-2">
        {avisoDebajo ? avisoUbicacion : null}

        <p role="status" className="sr-only">
          {anuncio}
        </p>
        <GrupoChips
          etiqueta="Qué lista ver"
          opciones={[
            { valor: "avisos", texto: "Avisos", cuenta: conteo(visibles.length) },
            { valor: "sismos", texto: "Sismos IGP", cuenta: sismos.sismos.length || undefined },
          ]}
          valor={lista}
          onCambio={elegirLista}
          // Sin partir el texto: si no caben los dos en un renglón, se apilan.
          className="px-4 pt-3 lg:border-b lg:border-borde lg:pb-3 *:min-w-min *:flex-1 *:whitespace-nowrap"
        />

        {/*
          En escritorio la lista se desplaza sola y el mapa se queda quieto. Es `relative` porque los
          textos `sr-only` son absolutos: sin eso se miden contra la página y la alargan en blanco.
        */}
        <m.div
          ref={cajaLista}
          layoutScroll
          className="lg:relative lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:overscroll-contain"
        >
          {/* El destino de «Ir a la lista de avisos» no se desmonta al cambiar de vista. */}
          <div id="lista-avisos" tabIndex={-1} className="space-y-2 p-4 outline-none">
            {/* Fuera de las dos listas: también se dice a quien está mirando los sismos. */}
            {errorRed ? (
              <div role="alert">
                <Aviso tono="alerta" icono="alerta">
                  {errorRed}
                </Aviso>
              </div>
            ) : null}
            {/* Cada lista llega y se va por su lado, igual que la marca de los dos botones de arriba. */}
            <Relevo clave={lista} desde={lista === "avisos" ? "izquierda" : "derecha"} className="space-y-2">
              {lista === "avisos" ? (
                <>
                  {/*
                    El título largo se parte al lado de «Entrar» en vez de mandarlo a otra fila (V2-109). Con letra
                    grande, si ya no le quedan 9rem, el botón baja de línea y no ensancha la página (V2-078).
                  */}
                  <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                    <h2 className="etiqueta-seccion min-w-[min(100%,9rem)] flex-1 text-balance">
                      {conteo(visibles.length) === undefined
                        ? "Avisos"
                        : `${visibles.length} aviso${visibles.length === 1 ? "" : "s"}`}
                      {rango !== "todo" ? ` · ${RANGOS.find((r) => r.id === rango)?.etiqueta}` : ""}
                      {desde && visibles.length > 1 ? ` · ${textoDeOrden(desde, ultimaConocida)}` : ""}
                    </h2>
                    {/*
                      Mirar el mapa no pide cuenta (ADR-043); entrar queda a un toque. En el celular va a la
                      izquierda: a la derecha caía bajo el botón redondo de «Reportar» (V2-150).
                    */}
                    <div className="order-first lateral:order-none">
                      <AccesoRapido />
                    </div>
                  </div>
                  {reportes.some((r) => r.esSemilla) ? (
                    <p className="text-xs text-tenue">Incluye datos sembrados de demo</p>
                  ) : null}
                  <AvisoListaIncompleta rango={rango} categoria={filtro} />

                  {referencia && visibles.length > 1 ? (
                    <GrupoChips<OrdenLista>
                      etiqueta="Orden de la lista"
                      opciones={[
                        {
                          valor: "cerca",
                          texto: referencia.de === "ti" ? "Más cerca" : "Distrito primero",
                        },
                        { valor: "recientes", texto: "Más recientes" },
                      ]}
                      valor={orden}
                      onCambio={setOrden}
                    />
                  ) : null}

                  <Relevo
                    clave={cargando ? "cargando" : visibles.length === 0 ? "vacia" : "filas"}
                    className="space-y-2"
                  >
                    {cargando ? (
                      <p className="py-8 text-center text-sm text-tenue">Cargando la red…</p>
                    ) : visibles.length === 0 ? (
                      errorRed ? null : (
                        <EstadoVacio icono="mapa">
                          {textoSinAvisos({
                            hayAvisos: reportes.length > 0,
                            conCategoria: filtro !== null,
                            conPeriodo: rango !== "todo",
                            modoApi: CONFIG.modoRegistro === "api",
                            sinSismos: sismos.noDisponible,
                          })}
                        </EstadoVacio>
                      )
                    ) : (
                      <ListaPorPartes
                        elementos={enOrden}
                        porParte={AVISOS_POR_PARTE}
                        reinicio={`${filtro}-${rango}-${claveDeOrden(desde)}`}
                        aLaVista={escritorio && !tapado ? (apuntado ?? marcado) : null}
                        onSenalar={setSenalado}
                        filas={recordado.filas.avisos}
                        onFilas={alCambiarFilas.avisos}
                        onVerMas={(n) => setAnuncio(`Se ven ${n} de ${visibles.length} avisos`)}
                        dibujar={({ reporte, distancia }) => (
                          <FilaAviso
                            reporte={reporte}
                            distancia={distancia}
                            activo={reporte.id === marcado}
                            apuntada={reporte.id === enLista}
                            onAbrir={abrirAviso}
                            minuto={Math.floor(Date.now() / 60_000)}
                          />
                        )}
                      />
                    )}
                  </Relevo>
                </>
              ) : (
                <>
                  {/* --- Sismos oficiales (ADR-042) --- */}
                  <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                    <TituloSismos />
                    {/* Con la lista vacía ya lo dice ella. */}
                    {sismos.degradado && !sismos.noDisponible && sismos.sismos.length > 0 ? (
                      <span className="text-xs text-ambar">{IGP_SIN_RESPUESTA}</span>
                    ) : null}
                  </div>
                  <AlertasDeAndroid />
                  <Relevo
                    clave={sismos.cargando ? "cargando" : sismos.sismos.length === 0 ? "vacia" : "filas"}
                    className="space-y-2"
                  >
                    {sismos.cargando ? (
                      <p className="py-8 text-center text-sm text-tenue">Consultando al IGP…</p>
                    ) : sismos.sismos.length === 0 ? (
                      <EstadoVacio icono="sismo">{textoSinSismos(sismos)}</EstadoVacio>
                    ) : (
                      <ListaPorPartes
                        elementos={sismos.sismos.map((entrada) => ({ id: entrada.sismo.id, entrada }))}
                        porParte={SISMOS_POR_PARTE}
                        filas={recordado.filas.sismos}
                        onFilas={alCambiarFilas.sismos}
                        onVerMas={(n) => setAnuncio(`Se ven ${n} de ${sismos.sismos.length} sismos`)}
                        dibujar={({ id, entrada }) => (
                          <TarjetaSismo
                            entrada={entrada}
                            mapa={sismos.mapaDe(id)}
                            onResponder={(intensidad) => sismos.responder(id, intensidad)}
                          />
                        )}
                      />
                    )}
                  </Relevo>
                </>
              )}
            </Relevo>
          </div>

          <div className="px-4 pb-4">
            {/* Va al distrito que se mira; con «Mi ubicación», a donde está la persona (V2-012, V2-108). */}
            <BotonTrafico
              centroBuscado={referencia?.de === "distrito" ? coordenadaDeDistrito(referencia.nombre) : null}
            />
          </div>
          {/* El pie de la app: en escritorio la página no se desplaza y el del layout no se vería. */}
          <footer className="hidden px-4 pb-4 lg:block apaisado:block">
            <RedesSociales conTitulo />
            <PieLegal />
          </footer>
        </m.div>
      </div>

      {escritorio ? (
        <DetalleEnPanel
          reporte={detalle}
          onCerrar={cerrarDetalle}
          recorrido={recorrido}
          onIr={abrirAviso}
          // Su borde cae sobre el de la columna del mapa: quieto no cambia nada y, al moverse, marca el canto.
          className="z-10 lg:-ml-px lg:border-l lg:border-borde lg:col-start-2 lg:row-span-2 lg:row-start-1 apaisado:sticky apaisado:top-0 apaisado:col-start-2 apaisado:row-span-2 apaisado:row-start-1 apaisado:h-dvh apaisado:self-start apaisado:border-l apaisado:border-borde apretado:col-start-1 apretado:col-end-3"
        />
      ) : (
        <HojaDetalle
          reporte={detalle}
          onCerrar={cerrarDetalle}
          mapa={falloBase ? undefined : recuadro}
          aMedias={aMedias}
          pagina={paginaPrevia}
        />
      )}
    </div>
  );
}
