"use client";

/* eslint-disable @next/next/no-img-element */

import { LIMITES_ANTISYBIL } from "@/lib/antisybil";
import { alVolverAtras, crearAtrasDeReporte, type AtrasDeReporte } from "@/lib/atras-reporte";
import * as m from "motion/react-m";
import { useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { useCallback, useEffect, useReducer, useRef, useState, useSyncExternalStore } from "react";
import { HospitalesCercanos } from "@/components/emergencia/HospitalesCercanos";
import { LlamadaUrgente } from "@/components/emergencia/LlamadaUrgente";
import { LlamarEmergencia } from "@/components/emergencia/LlamarEmergencia";
import { Crece } from "@/components/movimiento/Crece";
import { useApp } from "@/components/proveedores/AppProvider";
import { useRedibujarA } from "@/components/reportar/useRedibujarA";
import { CabeceraResultado } from "@/components/reportar/CabeceraResultado";
import { CodigoCopiable } from "@/components/reportes/CodigoCopiable";
import { useUbicacion } from "@/components/proveedores/UbicacionProvider";
import { Boton, FilaBotones } from "@/components/ui/Boton";
import { BotonConfirmar } from "@/components/ui/BotonConfirmar";
import { BotonEnlace } from "@/components/ui/BotonEnlace";
import { CampoArea, CampoLista } from "@/components/ui/Campo";
import { GrupoChips } from "@/components/ui/GrupoChips";
import { Icono } from "@/components/ui/Icono";
import { Aviso, Dato, EtiquetaSimulado, Tarjeta, TituloSeccion } from "@/components/ui/primitivos";
import { useSinToqueRepetido } from "@/components/ui/useSinToqueRepetido";
import {
  anotarEnvio,
  anotarFoto,
  borradorEnElServidor,
  DURA_FUERA_MS,
  escribirBorrador,
  leerBorrador,
  olvidarBorrador,
  olvidarEnvio,
  suscribirBorrador,
  type BorradorReporte,
} from "@/lib/borrador-reporte";
import {
  CATEGORIAS,
  esIdCategoria,
  obtenerCategoria,
  opcionDelTexto,
  textoAlElegirCategoria,
  textoConOpcion,
  tinte,
} from "@/lib/categorias";
import { CONFIG } from "@/lib/config";
import {
  diceLoMismo,
  envioParaRepetir,
  irAlPaso,
  TEXTO_ES_OTRO_AVISO,
  TEXTO_ETAPA,
  TEXTO_SALIO_EL_ANTERIOR,
  TEXTO_BORRAR_EN_DUDA,
  TEXTO_BORRAR_Y_SI_SALIO,
  TEXTO_SI_SALIO,
  textoEnvioEnDuda,
  type AvisoAEnviar,
  type EtapaFlujo,
  type ResultadoFlujo,
} from "@/lib/flujo-reporte";
import { formatearCoordenada } from "@/lib/geo";
import { limpiarYComprimirImagen } from "@/lib/imagen";
import { rutaDeAviso } from "@/lib/mapa/enlace";
import { RESORTE } from "@/lib/movimiento";
import {
  esMejorElQueHay,
  esperaMejorPunto,
  esReciente,
  leerPunto,
  MARGEN_GRANDE_M,
  puntoReciente,
  relevoAlDia,
  type LecturaDePunto,
} from "@/lib/punto-para-reportar";
import type { Coordenada, IdCategoria, Reporte } from "@/lib/tipos";
import { usePasosDeUbicacion } from "@/components/ubicacion/usePasosDeUbicacion";
import { describirZona, DISTRITOS_QUE_MAS_OCUPAN, listaDistritos } from "@/lib/zonas";

/**
 * Flujo de reporte en dos pasos: elegir la categoría, y contar y publicar (ADR-011). Enviar y ver el resultado no
 * piden nada.
 *
 * Regla de diseno: nada obligatorio salvo la categoria y la ubicacion. Si alguien
 * esta reportando algo que esta pasando ahora, cada campo obligatorio de mas es
 * una razon para cerrar la app.
 *
 * Las etapas que se muestran mientras se envia son las reales del pipeline
 * (validar, subir la foto, guardar en el registro), no una animacion de relleno.
 */

/**
 * Punto de respaldo para probar la demo en un escritorio sin GPS. Solo se ofrece con los
 * datos de demo activos (NEXT_PUBLIC_DATOS_DEMO=1): sin ellos, un vecino cuyo GPS falla
 * podría publicar un aviso en un punto ficticio que la red tomaría por real.
 */
const UBICACION_DEMO: Coordenada = { lat: -11.9762, lng: -76.9941 };

/** Un ejemplo de cada categoría para el cuadro de texto: el mismo para todas confundía (V1-007). */
const EJEMPLO_DE_TEXTO: Partial<Record<IdCategoria, string>> = {
  actividad_sospechosa: "Una moto sin placa da vueltas a la cuadra…",
  infraestructura: "Un poste caído o un hueco grande en la pista…",
  sismo_sentido: "Cuenta qué sentiste y dónde estabas…",
};

const MOTIVO_PUNTO_VENCIDO = "No se publicó porque tu ubicación era de hace más de 3 minutos.";
/** Si el envío anterior quizá salió, no se puede decir que no se publicó. */
const MOTIVO_SIN_REINTENTAR = "No reenviamos tu aviso: tu ubicación ya tenía más de 3 minutos.";

/** Lo más largo que puede decir la línea del lugar. */
const LUGARES_QUE_MAS_OCUPAN = DISTRITOS_QUE_MAS_OCUPAN.map((d) => `Lugar del aviso: Cerca de ${d}, el último que tenemos.`);

const COMPROBAR = "Comprobar mi aviso";
/** Un renglón también con letra grande, como «Publicar aviso»: al llegar el punto, el botón no cambia de alto (V2-214). */
const UBICANDO = "Ubicándote…";

/** El GPS no contestó y se queda el punto de hace poco. Corto: su sitio queda guardado también cuando todo va bien. */
const TEXTO_ULTIMO_PUNTO =
  "Es tu último punto y vale pocos minutos. Si te moviste, toca «Reintentar GPS» antes de publicar.";

/** Guarda el sitio de la frase más larga: si la que se ve cambia sola, lo de abajo no se mueve. */
function FraseConSitio({
  frase,
  otras,
  className,
  rol = "alert",
}: {
  frase: string;
  otras: readonly string[];
  className: string;
  /** Sin rol dentro de algo que ya se anuncia. */
  rol?: "alert" | null;
}) {
  return (
    <div className="grid *:col-start-1 *:row-start-1">
      {otras.map((otra) => (
        <span key={otra} aria-hidden="true" className={`invisible ${className}`}>
          {otra}
        </span>
      ))}
      <p role={rol ?? undefined} className={className}>
        {frase}
      </p>
    </div>
  );
}

/** navigator.vibrate no existe en iOS Safari; por eso nunca es la unica senal. */
function vibrar(patron: number | number[]): void {
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
    navigator.vibrate(patron);
  }
}

/** En qué paso se está. El lector de pantalla lo dice con el nombre del paso, al llegar a él. */
function NumeroDePaso({ paso }: { paso: 1 | 2 }) {
  return (
    <p aria-hidden className="text-sm text-tenue">
      Paso {paso} de 2
    </p>
  );
}

/** Solo donde «Publicar» no va pegado y el paso no subió a la pregunta (globals.css). */
function SubirALasOpciones({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="toque mb-2 w-full text-sm font-medium text-suave underline [@media(min-height:25.5rem)]:hidden"
    >
      Subir a las opciones
    </button>
  );
}

export function FlujoReporte() {
  const { enviarReporte } = useApp();
  const compartida = useUbicacion();

  // El panel comunitario de sismos enlaza a /reportar?categoria=sismo_sentido para que
  // "Yo tambien lo senti" sea un solo toque. Se valida contra el catalogo: un parametro
  // inventado en la URL no puede crear una categoria que no existe.
  const parametros = useSearchParams();
  const preseleccion = parametros.get("categoria");
  const categoriaPrevia =
    preseleccion !== null && esIdCategoria(preseleccion) && preseleccion !== "sismo_sentido"
      ? preseleccion
      : null;

  // Lo escrito y la foto viven fuera de esta pantalla (`borrador-reporte.ts`): al cambiar de pestaña, o si la
  // sesión se cae un momento al volver de la cámara, al volver sigue todo aquí (ADR-178).
  const { data: sesion } = useSession();
  const cuenta = sesion?.user?.id ?? null;
  const borrador = useSyncExternalStore(
    suscribirBorrador,
    () => leerBorrador(cuenta),
    borradorEnElServidor,
  );
  const { descripcion, archivo, enDuda, retomado } = borrador;
  const categoria = borrador.categoria ?? categoriaPrevia;
  /** La persona pidió mandarlo desde donde está ahora: ya no es el envío en duda con esta clave. */
  const [otroLugarQue, setOtroLugarQue] = useState<string | null>(null);
  const esElQueMande =
    enDuda !== null && otroLugarQue !== enDuda.clave && diceLoMismo(enDuda, { categoria, descripcion, archivo });
  /** Su aviso ya está en la lista. */
  const yaSalio = esElQueMande ? enDuda.salio : null;
  /** El envío en duda, para comprobarlo tal cual salió, esté donde esté la persona (ADR-157). */
  const porComprobar = esElQueMande && !yaSalio ? envioParaRepetir(enDuda, Date.now()) : null;
  const textoDeLaDuda = (boton: string) => {
    if (!enDuda) return "";
    if (yaSalio) return TEXTO_SI_SALIO;
    if (!esElQueMande) return enDuda.salio ? TEXTO_SALIO_EL_ANTERIOR : TEXTO_ES_OTRO_AVISO;
    return textoEnvioEnDuda(enDuda.hasta, boton, porComprobar ? Date.now() : enDuda.hasta);
  };
  /** Las demás frases que puede pasar a decir ese mismo sitio. */
  const otrasFrases = (boton: string) =>
    enDuda ? [textoEnvioEnDuda(enDuda.hasta, boton, 0), textoEnvioEnDuda(enDuda.hasta, boton, enDuda.hasta), TEXTO_ES_OTRO_AVISO] : [];
  /** Lo que había al abrir: el cuadro de texto y la foto quedan más abajo, y así se reconoce cuál es. No cambia al escribir. */
  const [loDejado] = useState(() =>
    [archivo && "Con foto", descripcion.trim() && `«${descripcion.trim()}»`].filter(Boolean).join(" · "),
  );
  const anotar = (parte: Partial<BorradorReporte>) =>
    escribirBorrador(cuenta, { categoria, ...parte });
  const setDescripcion = (texto: string) => anotar({ descripcion: texto });

  const [{ paso: pasoElegido, lado, cambios }, setPaso] = useReducer(irAlPaso, {
    paso: borrador.envio ? "enviando" : categoria ? "detalle" : "categoria",
    lado: 0,
    cambios: 0,
  });
  // Sin categoría no hay detalle que mostrar: el borrador se olvidó mientras tanto.
  const paso = pasoElegido === "detalle" && !categoria ? "categoria" : pasoElegido;
  const entrada = lado === 0 ? "" : lado === 1 ? "paso-entra" : "paso-entra paso-atras";
  /** El radio de las tarjetas, en px: mientras la caja se pliega, Motion corrige la esquina solo si es un número. */
  const [radio, setRadio] = useState<number>();
  const medirRadio = useCallback((tarjeta: HTMLElement | null) => {
    if (tarjeta) setRadio(parseFloat(getComputedStyle(tarjeta).borderTopLeftRadius));
  }, []);
  /**
   * La caja, el icono y el nombre de la tarjeta tocada viajan a la cabecera del paso 2. Solo de ida: `vez` cambia
   * en cada paso, y así al volver no sale nada de la cabecera, que está donde van el 105, el 116 y el 106.
   */
  const viaja = (pieza: string, vez: number) => ({
    layoutId: `${pieza}-${vez}`,
    // Se mide al cambiar de paso, no con cada letra que se escribe.
    layoutDependency: cambios,
    transition: RESORTE,
  });
  const [vistaPrevia, setVistaPrevia] = useState<string | null>(null);
  /** La foto se esta limpiando y comprimiendo (ADR-056). */
  const [procesandoFoto, setProcesandoFoto] = useState(false);
  const [errorFoto, setErrorFoto] = useState<string | null>(null);
  const [coordenada, setCoordenada] = useState<Coordenada | null>(null);
  /** Radio de incertidumbre que reporta el navegador, en metros. */
  const [precisionM, setPrecisionM] = useState<number | null>(null);
  const [zonaManual, setZonaManual] = useState<string | null>(null);
  const [estadoGps, setEstadoGps] = useState<"inactivo" | "buscando" | "listo" | "error">(
    "inactivo",
  );
  /** La persona tocó «Reintentar GPS» y todavía no hay respuesta. */
  const [reintentando, setReintentando] = useState(false);
  /** Se tocó «Publicar» con un punto vencido: hay que decir por qué no salió. */
  const [puntoVencido, setPuntoVencido] = useState(false);
  const [etapa, setEtapa] = useState<EtapaFlujo>(borrador.envio ? "guardando" : "validando");
  const [resultado, setResultado] = useState<ResultadoFlujo | null>(null);
  useRedibujarA(enDuda?.hasta ?? null);
  const motivoVencido = enDuda === null ? MOTIVO_PUNTO_VENCIDO : MOTIVO_SIN_REINTENTAR;

  /** Ya se preguntó qué vio, al tocar «Publicar» sin haberlo dicho: una sola vez por aviso (ADR-172). */
  const [yaPregunto, setYaPregunto] = useState(false);
  const preguntando =
    paso === "detalle" && yaPregunto && descripcion.trim() === "" && !porComprobar && !yaSalio;
  // El botón pasa a «Publicar así» en el mismo sitio: un doble toque no puede contestar la pregunta sin leerla.
  useSinToqueRepetido(preguntando);
  const pregunta = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Con muy poca altura «Publicar» no va pegado (globals.css): subir a la pregunta lo sacaría de la vista.
    if (!preguntando || !window.matchMedia("(min-height: 25.5rem)").matches) return;
    pregunta.current?.scrollIntoView({ block: "start", behavior: "instant" });
  }, [preguntando]);

  /** Con muy poca altura la pantalla no sube sola y las opciones quedan muy arriba: esto lleva a ellas. */
  const verOpciones = () => {
    pregunta.current?.scrollIntoView({ block: "start", behavior: "instant" });
    pregunta.current?.querySelector("button")?.focus({ preventScroll: true });
  };

  const montada = useRef(true);
  const inputArchivo = useRef<HTMLInputElement>(null);
  /** Cuándo se leyó el punto que está en pantalla. */
  const leidoEn = useRef<number | null>(null);
  /** Su margen, para compararlo cuando conteste una lectura pedida antes. */
  const margen = useRef<number | null>(null);
  const ponerPunto = useCallback((lectura: LecturaDePunto | null) => {
    setCoordenada(lectura?.coordenada ?? null);
    setPrecisionM(lectura?.precisionM ?? null);
    margen.current = lectura?.precisionM ?? null;
    leidoEn.current = lectura?.leidoEn ?? null;
  }, []);

  /** Cada lectura lleva su número: si se pide otra, lo que conteste la anterior ya no cuenta. */
  const pasos = usePasosDeUbicacion();
  const lecturaVigente = useRef(0);
  const pedirUbicacion = useCallback(async () => {
    const mia = ++lecturaVigente.current;
    setEstadoGps("buscando");
    try {
      const lectura = await leerPunto();
      if (mia !== lecturaVigente.current) return;
      const actual =
        leidoEn.current === null ? null : { precisionM: margen.current, leidoEn: leidoEn.current };
      if (esMejorElQueHay(actual, lectura, Date.now())) {
        // Se queda el que había, y la pantalla dice que es el último y no el de ahora.
        setEstadoGps("error");
      } else {
        ponerPunto(lectura);
        setEstadoGps("listo");
      }
    } catch (fallo) {
      if (mia !== lecturaVigente.current) return;
      // Un punto viejo pondría el aviso donde la persona ya no está: se queda solo si es de hace poco.
      if (fallo === "sin_permiso" || !esReciente(leidoEn.current, Date.now())) {
        ponerPunto(null);
      }
      setEstadoGps("error");
    }
    setReintentando(false);
  }, [ponerPunto]);

  /** Lo pidió la persona porque el punto en pantalla no le sirve: «Publicar» espera la respuesta. */
  const reintentarGps = () => {
    // El botón que se tocó se va mientras busca: el foco se queda en el paso y no se pierde.
    document.getElementById("paso-reporte")?.focus({ preventScroll: true });
    setReintentando(true);
    void pedirUbicacion();
  };

  /** La persona ya decidió con el punto que ve: lo que conteste la lectura en camino no lo cambia. */
  const quedarseConEstePunto = () => {
    lecturaVigente.current += 1;
    setReintentando(false);
    setEstadoGps("listo");
  };

  /** El punto en pantalla ya venció: se suelta y se lee otro, sin tocar el texto ni la foto. */
  const soltarPuntoVencido = () => {
    ponerPunto(null);
    void pedirUbicacion();
  };

  // «Atrás» del teléfono en el paso 2 vuelve al paso 1 sin perder el texto ni la foto (ADR-160).
  const atras = useRef<AtrasDeReporte | null>(null);
  const alNavegar = useRef<(hacia: "atras" | "adelante") => void>(() => {});
  useEffect(() => {
    alNavegar.current = (hacia) => {
      if (hacia === "adelante") {
        if (paso === "categoria" && categoria) setPaso("detalle");
        return;
      }
      const que = alVolverAtras(paso, resultado?.ok === true);
      if (que === "al_paso_1") setPaso("categoria");
      else if (que === "empezar_de_nuevo") reiniciar();
      else if (que === "quedarse") atras.current?.entrar();
    };
  });
  useEffect(() => {
    atras.current = crearAtrasDeReporte(window, (hacia) => alNavegar.current(hacia));
    return () => atras.current?.soltar();
  }, []);
  const pasoAnterior = useRef(paso);
  useEffect(() => {
    const antes = pasoAnterior.current;
    pasoAnterior.current = paso;
    if (paso === "categoria" && antes !== "categoria") atras.current?.salir();
    if (paso !== "detalle") return;
    return atras.current?.entrar();
  }, [paso]);

  // Al cambiar de paso el contenido anterior desaparece: el foco pasa al paso nuevo para que
  // el teclado y el lector de pantalla no vuelvan al inicio de la página (V1-028).
  const primerPaso = useRef(true);
  useEffect(() => {
    if (primerPaso.current) {
      primerPaso.current = false;
      return;
    }
    const nuevo = document.getElementById("paso-reporte");
    nuevo?.focus({ preventScroll: true });
    // Si el comienzo del paso quedó más arriba de lo que se ve, se sube hasta él; si se ve, nada salta.
    nuevo?.firstElementChild?.scrollIntoView({ block: "nearest" });
  }, [paso]);

  useEffect(() => {
    if (paso !== "detalle" || estadoGps !== "inactivo") return;

    // Si el proveedor compartido ya tiene una posicion reciente, se muestra al instante
    // y aun asi se pide una lectura fresca: en una emergencia, esperar al GPS con la
    // pantalla en blanco es justo lo que hace que la gente cierre la app.
    const punto = puntoReciente(compartida, Date.now());
    if (punto && compartida.actualizadoEn !== null) {
      ponerPunto({
        coordenada: punto,
        precisionM: compartida.precisionM,
        leidoEn: compartida.actualizadoEn,
      });
      setEstadoGps("listo");
    }
    void pedirUbicacion();
  }, [compartida, estadoGps, paso, pedirUbicacion, ponerPunto]);

  useEffect(() => {
    if (!archivo) {
      setVistaPrevia(null);
      return;
    }
    const url = URL.createObjectURL(archivo);
    setVistaPrevia(url);
    return () => URL.revokeObjectURL(url);
  }, [archivo]);

  const reiniciar = () => {
    olvidarBorrador();
    lecturaVigente.current += 1;
    setPaso("categoria");
    setErrorFoto(null);
    setReintentando(false);
    setPuntoVencido(false);
    setYaPregunto(false);
    ponerPunto(null);
    setZonaManual(null);
    setEstadoGps("inactivo");
    setResultado(null);
  };

  const mostrarResultado = useCallback(async (envio: Promise<ResultadoFlujo>) => {
    const res = await envio;
    if (!montada.current) return;
    setResultado(res);
    setPaso("resultado");
    olvidarEnvio(envio);
  }, []);

  // Se salió con el envío en camino: al volver se espera su respuesta, o se muestra si ya llegó.
  const envioAlAbrir = useRef(borrador.envio);
  useEffect(() => {
    montada.current = true;
    if (envioAlAbrir.current) void mostrarResultado(envioAlAbrir.current);
    return () => {
      montada.current = false;
    };
  }, [mostrarResultado]);

  const mandar = async (aviso: AvisoAEnviar) => {
    // Uno a la vez: el segundo toque, si llega, es del mismo.
    if (leerBorrador(cuenta).envio) return;
    setPuntoVencido(false);
    setPaso("enviando");
    setEtapa("validando");

    // Aunque no se haya escrito nada, hay un aviso del que cuelga el envío.
    anotar({});
    const envio = enviarReporte(aviso, setEtapa);
    // Lo escrito se olvida al publicarse aunque esta pantalla ya no esté: no puede ofrecerse otra vez.
    anotarEnvio(cuenta, envio, aviso, Date.now());
    const res = await envio;

    // Confirmacion fisica: en la calle la persona puede haber bajado el telefono o estar
    // mirando la situacion en vez de la pantalla. Dos pulsos si salio, uno largo si no.
    vibrar(res.ok ? [40, 60, 40] : 180);
    await mostrarResultado(envio);
  };

  const enviar = async () => {
    if (!categoria || !coordenada) return;
    let desde = coordenada;
    if (!esReciente(leidoEn.current, Date.now())) {
      const relevo = relevoAlDia(compartida, { coordenada, precisionM }, Date.now());
      if (!relevo) {
        vibrar(180);
        setPuntoVencido(true);
        setPaso("detalle");
        soltarPuntoVencido();
        return;
      }
      ponerPunto(relevo);
      desde = relevo.coordenada;
    }
    // Si falla el envío, «Reintentar» publica el punto que se vio, no uno que llegó mientras tanto.
    if (estadoGps === "buscando") quedarseConEstePunto();
    await mandar({
      categoria,
      // Se lee ahora y no del dibujo: la opción que se acaba de tocar también va.
      descripcion: leerBorrador(cuenta).descripcion,
      coordenada: desde,
      archivo,
      zonaNombreManual: zonaManual,
    });
  };

  const verElQueSalio = (reporte: Reporte) => {
    setResultado({ ok: true, reporte, corroboro: [], yaHabiaSalido: true });
    setPaso("resultado");
    olvidarBorrador();
  };

  /** La pantalla vuelve a decir lo que se mandó, para comprobarlo. */
  const volverAlQueMande = () => {
    if (enDuda) anotar(enDuda.aviso);
    setOtroLugarQue(null);
    setPuntoVencido(false);
    setYaPregunto(false);
  };

  /** Sin nada dicho, primero se pregunta; la segunda vez sale así, para no trabar a quien está en peligro (ADR-172). */
  const publicar = () => {
    if (yaSalio) verElQueSalio(yaSalio);
    else if (porComprobar) void mandar(porComprobar);
    else if (yaPregunto || descripcion.trim() !== "") void enviar();
    else setYaPregunto(true);
  };

  // --- Paso 1: categoria ----------------------------------------------------

  if (paso === "categoria") {
    return (
      <div
        id="paso-reporte"
        tabIndex={-1}
        role="group"
        aria-label="Paso 1 de 2: elige qué está pasando"
        className={`space-y-3 px-4 outline-none ${entrada}`}
      >
        <LlamadaUrgente />
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
          <p className="text-base text-suave">¿Qué está pasando?</p>
          <NumeroDePaso paso={1} />
        </div>
        {/*
          sismo_sentido ya no se reporta a mano (ADR-042): el sismo llega del IGP y el
          vecino responde la intensidad desde la alarma. La categoria se conserva en
          categorias.ts porque el backend usa el mismo indice.
        */}
        {CATEGORIAS.filter((c) => c.id !== "sismo_sentido").map((c) => (
          <m.button
            key={c.id}
            {...viaja(`caja-${c.id}`, cambios)}
            ref={medirRadio}
            style={{ borderRadius: radio }}
            type="button"
            onClick={() => {
              const queda = textoAlElegirCategoria(categoria, c.id, descripcion);
              anotar({ categoria: c.id, ...(queda === descripcion ? {} : { descripcion: queda }) });
              // Se pregunta de nuevo: el primer toque en una opción solo la marca (V2-160).
              setYaPregunto(false);
              setPaso("detalle");
            }}
            className="tarjeta flex w-full flex-wrap items-start gap-3.5 p-4 text-left transition motion-safe:active:scale-[0.99]"
          >
            <span
              className="grid h-11 w-11 shrink-0 place-items-center rounded-xl"
              style={{ backgroundColor: tinte(c.color, 12), color: c.color }}
            >
              <m.span {...viaja(`icono-${c.id}`, cambios)}>
                <Icono nombre={c.icono} className="h-6 w-6" />
              </m.span>
            </span>
            <span className="min-w-[min(100%,9rem)] flex-1 [overflow-wrap:break-word]">
              <m.span
                {...viaja(`nombre-${c.id}`, cambios)}
                className="block w-fit text-base font-semibold text-texto"
              >
                {c.nombre}
              </m.span>
              <span className="mt-0.5 block text-sm leading-relaxed text-suave">
                {c.descripcionCorta}
              </span>
              <span className="mt-1.5 block text-sm leading-relaxed text-tenue">{c.ejemplos}</span>
            </span>
          </m.button>
        ))}

        <Aviso tono="info" icono="candado">
          Reportas con un nombre de usuario inventado (alias). Tu nombre y tu correo no se publican.
        </Aviso>
      </div>
    );
  }

  // --- Paso 2: detalle ------------------------------------------------------

  if (paso === "detalle" && categoria) {
    const cat = obtenerCategoria(categoria);
    const buscando = estadoGps === "buscando";
    const esperaPunto = coordenada !== null && esperaMejorPunto(buscando, precisionM);
    const listoParaEnviar = coordenada !== null && !reintentando && !esperaPunto;
    const tocarPublica = preguntando && listoParaEnviar;
    // Lo escrito puede venir de otro sitio: el lugar se lee justo encima de «Publicar», sin ir a buscarlo.
    const cuando = buscando ? "hace un momento" : estadoGps === "error" ? "el último que tenemos" : "donde estás ahora";
    const dondeLoMande = yaSalio
      ? yaSalio.zonaNombre
      : porComprobar
        ? (porComprobar.zonaNombreManual ?? describirZona(porComprobar.coordenada).etiqueta)
        : null;
    const lugar = dondeLoMande
      ? `Lugar del aviso: ${dondeLoMande}, donde lo mandaste.`
      : !(retomado || puntoVencido)
        ? null
        : coordenada
          ? `Lugar del aviso: ${zonaManual ?? describirZona(coordenada).etiqueta}, ${cuando}.`
          : "Lugar del aviso: donde estés ahora.";
    const queViste = `${categoria === "sismo_sentido" ? "¿Qué tan fuerte lo sentiste?" : "¿Qué viste?"} Toca una${
      tocarPublica ? " y se publica" : ""
    }`;

    return (
      <div
        key="detalle"
        id="paso-reporte"
        tabIndex={-1}
        role="group"
        aria-label="Paso 2 de 2: cuenta qué viste"
        className={`space-y-4 px-4 outline-none ${entrada}`}
      >
        {/* Lo primero del paso: junto a la ubicación quedaba bajo el borde de la pantalla (V2-142). */}
        {enDuda ? (
          <div>
            <FraseConSitio
              frase={textoDeLaDuda(porComprobar ? COMPROBAR : "Publicar aviso")}
              otras={otrasFrases(COMPROBAR)}
              className={`text-base leading-relaxed ${enDuda.salio ? "text-texto" : "text-ambar"}`}
            />
            {/* Con muy poca altura el botón de abajo no va pegado y queda lejos de la frase que lo nombra. */}
            <div
              className={`mt-2 [@media(min-height:25.5rem)]:hidden ${porComprobar || yaSalio ? "" : "invisible"}`}
            >
              <Boton onClick={() => publicar()} inmediato className="w-full">
                {/* El texto cambia solo cuando llega la lista: los dos ocupan el mismo sitio. */}
                <span className="grid *:col-start-1 *:row-start-1">
                  <span className={yaSalio ? "invisible" : undefined}>{COMPROBAR}</span>
                  <span className={yaSalio ? undefined : "invisible"}>Ver mi aviso</span>
                </span>
              </Boton>
            </div>
            {!esElQueMande && !enDuda.salio && envioParaRepetir(enDuda, Date.now()) ? (
              <Boton onClick={volverAlQueMande} variante="texto">
                Volver al que mandé
              </Boton>
            ) : (
              <BotonEnlace href={enDuda.salio ? rutaDeAviso(enDuda.salio.id) : "/mapa"} variante="texto">
                {enDuda.salio ? "Verlo en el Mapa" : "Buscarlo en el Mapa"}
              </BotonEnlace>
            )}
          </div>
        ) : null}
        {retomado ? (
          <Tarjeta como="div" relleno="chico">
            <p className="text-base leading-snug text-texto">
              {enDuda === null ? "Dejaste este aviso sin publicar." : "Este es el aviso que dejaste."}
            </p>
            {/* El botón va debajo: al lado, en un teléfono angosto, dejaba ver una sola palabra (V2-212). */}
            {loDejado ? <p className="line-clamp-1 text-sm text-suave">{loDejado}</p> : null}
            <BotonConfirmar
              etiqueta="Empezar de nuevo"
              pregunta={
                enDuda === null ? (
                  "¿Borrar este aviso y empezar otro? No se puede recuperar."
                ) : (
                  <FraseConSitio
                    frase={enDuda.salio ? TEXTO_BORRAR_Y_SI_SALIO : TEXTO_BORRAR_EN_DUDA}
                    otras={[TEXTO_BORRAR_EN_DUDA, TEXTO_BORRAR_Y_SI_SALIO]}
                    className=""
                    rol={null}
                  />
                )
              }
              etiquetaConfirmar={enDuda === null ? "Sí, borrar" : "Sí, borrar de aquí"}
              enlace={enDuda === null ? undefined : { texto: "Ir a «Tus avisos»", href: "/cuenta#reportes" }}
              onConfirmar={reiniciar}
              className="toque text-sm font-medium text-suave underline"
            />
          </Tarjeta>
        ) : null}
        <div className="flex flex-wrap items-center justify-between gap-x-3">
          <Boton onClick={() => setPaso("categoria")} variante="texto">
            <Icono nombre="flecha" className="h-3.5 w-3.5 rotate-180" />
            Cambiar categoría
          </Boton>
          <NumeroDePaso paso={2} />
        </div>

        {/* La tarjeta tocada se pliega hasta aquí. Con fondo opaco: en el camino pasa por encima de lo demás. */}
        <m.div
          {...viaja(`caja-${cat.id}`, cambios - 1)}
          data-quieto={lado === 1 || undefined}
          className="tarjeta relative z-[1] flex flex-wrap items-center gap-3 p-[16px]"
          style={{
            borderColor: tinte(cat.color, 33),
            borderRadius: radio,
            background: `linear-gradient(${tinte(cat.color, 7)}, ${tinte(cat.color, 7)}), var(--color-fondo)`,
          }}
        >
          <m.span {...viaja(`icono-${cat.id}`, cambios - 1)}>
            <Icono nombre={cat.icono} className="h-5 w-5" />
          </m.span>
          <m.span
            {...viaja(`nombre-${cat.id}`, cambios - 1)}
            layout="position"
            className="text-sm font-medium"
          >
            {cat.nombre}
          </m.span>
        </m.div>

        <div ref={pregunta} className="scroll-mt-[calc(env(safe-area-inset-top,0px)+1rem)]">
          <h2 className="mb-2 text-base font-semibold text-texto">{queViste}</h2>

          {/* Un toque en vez de teclear. En sismos hacen de escala de intensidad. Sin el color de la
              categoría: relleno, el de «Actividad sospechosa» parecería un botón de emergencia. */}
          <GrupoChips
            etiqueta={queViste}
            opciones={cat.sugerencias.map((s) => ({ valor: s, texto: s }))}
            valor={opcionDelTexto(cat.id, descripcion)}
            onCambio={(opcion) => {
              setDescripcion(textoConOpcion(cat.id, descripcion, opcion));
              if (tocarPublica) void enviar();
            }}
            alQuitar={() => setDescripcion(textoConOpcion(cat.id, descripcion, null))}
            className="mb-3"
          />

          <CampoArea
            id="descripcion"
            etiqueta="O cuéntalo con tus palabras (opcional)"
            value={descripcion}
            onChange={(e) => setDescripcion(e.target.value.slice(0, 280))}
            rows={3}
            placeholder={EJEMPLO_DE_TEXTO[cat.id] ?? "Cuenta con pocas palabras qué pasó…"}
            ayuda={`${descripcion.length}/280`}
          />
        </div>

        <div>
          <TituloSeccion>Evidencia (opcional)</TituloSeccion>
          <input
            ref={inputArchivo}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={async (e) => {
              const crudo = e.target.files?.[0] ?? null;
              // Se vacia el input para poder reelegir la misma foto tras un error.
              e.target.value = "";
              if (!crudo) return;

              setErrorFoto(null);
              setProcesandoFoto(true);
              // Deja el borrador creado: la foto se anota ahí aunque esta pantalla ya no esté.
              anotar({});
              try {
                // El original nunca sigue viaje (ADR-056): lo que se guarda, se
                // previsualiza y se sube es la copia sin EXIF/GPS y comprimida.
                anotarFoto(cuenta, await limpiarYComprimirImagen(crudo));
              } catch {
                anotarFoto(cuenta, null);
                setErrorFoto("No se pudo procesar esa imagen. Intenta con otra foto.");
              } finally {
                setProcesandoFoto(false);
              }
            }}
          />
          {vistaPrevia ? (
            <div className="relative">
              <img
                src={vistaPrevia}
                alt="Vista previa de la evidencia"
                className="w-full rounded-xl border border-borde object-cover"
              />
              {/* Fondo propio: el botón va sobre la foto, que puede ser de cualquier color. */}
              <span className="absolute right-2 top-2 rounded-full bg-fondo">
                <Boton variante="icono" onClick={() => anotar({ archivo: null })} aria-label="Quitar foto">
                  <Icono nombre="cerrar" className="h-4 w-4" />
                </Boton>
              </span>
            </div>
          ) : (
            <Boton
              cargando={procesandoFoto}
              onClick={() => inputArchivo.current?.click()}
              variante="secundario"
              className="w-full"
            >
              <Icono nombre="camara" className="h-5 w-5" />
              {procesandoFoto ? "Procesando la foto…" : "Tomar o elegir una foto"}
            </Boton>
          )}
          {errorFoto ? (
            <div role="alert" className="mt-2">
              <Aviso tono="alerta" icono="alerta">
                {errorFoto}
              </Aviso>
            </div>
          ) : null}
          <p className="mt-1.5 text-base leading-relaxed text-tenue">
            Antes de subirla, la foto se comprime y se le quitan los metadatos (ubicación GPS y
            datos del teléfono): lo único que viaja es la imagen.
          </p>
        </div>

        <div>
          <TituloSeccion>Ubicación</TituloSeccion>
          <Tarjeta como="div" relleno="chico">
            {/* Si el GPS no contesta, el motivo se lee aquí: pegado al fondo tapaba «Reintentar GPS» (V2-075). */}
            {puntoVencido && (estadoGps === "error" || enDuda === null) ? (
              <p role="alert" className="mb-2 text-base leading-relaxed text-ambar">
                {estadoGps === "error" ? motivoVencido : ""}{" "}
                {enDuda === null
                  ? "Lo que escribiste y tu foto siguen aquí: cuando salga la ubicación nueva, vuelve a tocar «Publicar aviso»."
                  : null}
              </p>
            ) : null}
            {enDuda && dondeLoMande ? (
              <div className="space-y-2.5">
                <p className="flex items-center gap-2 text-base text-texto">
                  <Icono nombre="ubicacion" className="h-4 w-4 shrink-0 text-suave" />
                  {dondeLoMande}
                </p>
                <p className="text-base leading-relaxed text-tenue">
                  Desde ahí lo mandaste, y ahí sale. Si usas otro lugar, será otro aviso.
                </p>
                <Boton onClick={() => setOtroLugarQue(enDuda.clave)} variante="secundario" className="w-full">
                  Usar mi ubicación de ahora
                </Boton>
              </div>
            ) : coordenada || buscando ? (
              // La misma forma mientras busca, con el punto y si el GPS falla: nada se mueve al contestar (V2-211).
              <>
                {(() => {
                  const zona = coordenada ? describirZona(coordenada) : null;
                  const etiqueta = zona ? (zonaManual ?? zona.etiqueta) : UBICANDO;
                  // El navegador se ubica por wifi o IP cuando no hay GPS: ahi el error puede
                  // ser de kilometros y ningun catalogo de distritos lo puede arreglar.
                  const precisionPobre = precisionM !== null && precisionM > MARGEN_GRANDE_M;
                  const alDia = estadoGps !== "error";
                  const bueno = zona?.confiable && alDia && !precisionPobre && !esperaPunto;

                  return (
                    <>
                      <div className="flex min-h-12 flex-wrap items-center gap-x-2">
                        <span className="flex min-w-[min(100%,9rem)] flex-1 items-center gap-2">
                          <Icono
                            nombre="ubicacion"
                            className={`h-4 w-4 shrink-0 ${bueno ? "text-exito" : zona ? "text-ambar" : "text-suave"}`}
                          />
                          <span className={`text-base ${zona ? "text-texto" : "text-suave"}`}>{etiqueta}</span>
                          {zona && zonaManual ? (
                            <span className="rounded-full bg-superficie-alta px-2 py-0.5 text-xs text-tenue">
                              corregido
                            </span>
                          ) : null}
                        </span>
                        {/* Su sitio queda guardado: si el GPS falla, aparece sin mover nada. */}
                        <span className={alDia ? "invisible" : undefined}>
                          <Boton onClick={reintentarGps} variante="texto">
                            Reintentar GPS
                          </Boton>
                        </span>
                      </div>

                      <p className={`font-mono text-xs text-tenue ${coordenada ? "" : "invisible"}`}>
                        {formatearCoordenada(coordenada ?? UBICACION_DEMO)}
                        {coordenada && precisionM === null ? "" : ` · ±${Math.round(precisionM ?? 10)} m`}
                      </p>
                      {/* En el mismo sitio: cambie a lo que cambie, el distrito y lo de abajo no se mueven. */}
                      <div className="mt-0.5 grid text-base leading-relaxed *:col-start-1 *:row-start-1">
                        <span aria-hidden="true" className="invisible">
                          {TEXTO_ULTIMO_PUNTO}
                        </span>
                        {!alDia ? (
                          <p role="alert" className="text-ambar">
                            {TEXTO_ULTIMO_PUNTO}
                          </p>
                        ) : coordenada && buscando ? (
                          <p className="text-suave">Buscando una ubicación más reciente…</p>
                        ) : (
                          <p className="text-tenue">Se redondea a unos 100 m antes de salir del teléfono.</p>
                        )}
                      </div>

                      {esperaPunto ? (
                        <div className="mt-2 space-y-2.5">
                          <p className="text-base leading-relaxed text-ambar">
                            Este punto tiene un margen de ±{Math.round(precisionM ?? 0)} m: tu aviso
                            puede salir lejos de donde estás. Espera unos segundos a que salga uno más
                            exacto{reintentando ? "." : ", o usa este si te sirve así."}
                          </p>
                          {reintentando ? null : (
                            <Boton
                              onClick={() => {
                                // Este botón desaparece: el foco se queda en el paso y nada se mueve.
                                document.getElementById("paso-reporte")?.focus({ preventScroll: true });
                                quedarseConEstePunto();
                              }}
                              variante="secundario"
                              className="w-full"
                            >
                              Usar este punto
                            </Boton>
                          )}
                        </div>
                      ) : precisionPobre ? (
                        <div className="mt-2 space-y-2.5">
                          <p className="text-base leading-relaxed text-ambar">
                            Tu ubicación no es exacta: puede fallar por unos {Math.round(precisionM)} m.
                            {alDia ? " Acércate a una ventana y toca «Reintentar GPS», o publica así." : ""}
                          </p>
                          {alDia ? (
                            <Boton onClick={reintentarGps} variante="secundario" className="w-full">
                              Reintentar GPS
                            </Boton>
                          ) : null}
                        </div>
                      ) : null}

                      {zona && !zona.confiable && !zonaManual ? (
                        <p className="mt-2 text-base leading-relaxed text-ambar">
                          Estás entre distritos. Lo detectado es una aproximación.
                        </p>
                      ) : null}

                      <div className="mt-3">
                        <CampoLista
                          id="distrito"
                          etiqueta="Distrito (corrígelo si no es el tuyo)"
                          disabled={!zona}
                          value={zona ? (zonaManual ?? zona.distrito ?? "") : ""}
                          onChange={(e) => setZonaManual(e.target.value || null)}
                        >
                          <option value="">{zona ? "Sin especificar" : UBICANDO}</option>
                          {listaDistritos().map((d) => (
                            <option key={d} value={d}>
                              {d}
                            </option>
                          ))}
                        </CampoLista>
                      </div>
                      {zona && zonaManual !== null && zonaManual !== zona.distrito ? (
                        <p className="mt-2 text-base leading-relaxed text-tenue">
                          Tu aviso dirá «{zonaManual}», pero el punto en el mapa sigue siendo el de
                          tu ubicación real: así se evita publicar avisos desde lejos.
                        </p>
                      ) : null}
                    </>
                  );
                })()}
              </>
            ) : (
              // El margen evita que un botón, al recibir el foco, quede debajo de «Publicar».
              <div className="space-y-2.5 [&_button]:scroll-mb-48">
                <p role={estadoGps === "error" ? "alert" : undefined} className="text-base leading-relaxed text-suave">
                  {estadoGps === "error"
                    ? "No pudimos saber dónde estás: la ubicación está apagada, sin permiso o sin señal."
                    : "Hace falta la ubicación para publicar el aviso."}
                </p>
                {estadoGps === "error" || !CONFIG.datosDemo ? (
                  <p className="text-base leading-relaxed text-tenue">
                    {estadoGps === "error"
                      ? `Revisa que la ubicación del teléfono esté encendida. ${pasos} Luego toca «Reintentar GPS». Sin tu ubicación no se puede publicar el aviso.`
                      : "Activa la ubicación de este sitio en los ajustes del navegador y toca «Reintentar GPS»."}
                  </p>
                ) : null}
                <FilaBotones>
                  <Boton onClick={reintentarGps} variante="secundario">
                    Reintentar GPS
                  </Boton>
                  {CONFIG.datosDemo ? (
                    <Boton
                      onClick={() => {
                        lecturaVigente.current += 1;
                        setReintentando(false);
                        ponerPunto({
                          coordenada: UBICACION_DEMO,
                          precisionM: null,
                          leidoEn: Date.now(),
                        });
                        setEstadoGps("listo");
                      }}
                      variante="secundario"
                    >
                      Usar ubicación de demo
                    </Boton>
                  ) : null}
                </FilaBotones>
              </div>
            )}
          </Tarjeta>
        </div>

        {/*
          Pegajoso al fondo: con las sugerencias largas de actividad sospechosa, el paso 2
          pasa de 800 px y el boton quedaba ~200 px por debajo del pliegue, fuera del
          alcance del pulgar. Se ancla por encima de la barra de pestanas.
        */}
        <div className="sticky bottom-[calc(var(--alto-barra)+env(safe-area-inset-bottom,0px)+0.5rem)] z-10 -mx-4 bg-fondo px-4 pb-2 pt-3">
          {puntoVencido && estadoGps !== "error" ? (
            <p role="alert" className="mb-2 text-xs leading-relaxed text-ambar">
              {motivoVencido}
            </p>
          ) : null}
          {lugar ? (
            <p className="mb-2 grid text-sm leading-snug text-texto *:col-start-1 *:row-start-1">
              {/* La frase más larga guarda el sitio: al llegar la ubicación no se mueven ni «Publicar» ni las opciones. */}
              {LUGARES_QUE_MAS_OCUPAN.map((frase) => (
                <span key={frase} aria-hidden="true" className="invisible">
                  {frase}
                </span>
              ))}
              <span id="lugar-del-aviso">{lugar}</span>
            </p>
          ) : null}
          <div role="status">
            {tocarPublica ? (
              <>
                <p className="mb-2 text-sm leading-snug text-texto">
                  Falta decir qué viste. Toca una opción y se publica.
                </p>
                <SubirALasOpciones onClick={verOpciones} />
              </>
            ) : null}
          </div>
          <Boton
            disabled={!listoParaEnviar && !porComprobar && !yaSalio}
            onClick={publicar}
            inmediato
            tamano="grande"
            aria-describedby={lugar ? "lugar-del-aviso" : undefined}
            className="w-full"
          >
            <Icono nombre={yaSalio ? "check" : "reportar"} className="h-5 w-5" />
            {/* El boton explica por que esta apagado, en vez de quedarse gris y mudo. */}
            {yaSalio
              ? "Ver mi aviso"
              : porComprobar
                ? COMPROBAR
                : listoParaEnviar
                  ? preguntando
                    ? "Publicar así"
                    : enDuda && !esElQueMande
                      ? "Publicar como otro"
                      : "Publicar aviso"
                  : (
                      // Guarda el sitio de «Publicar aviso», que con letra al 200 % ocupa dos renglones (V2-214).
                      <span className="grid items-center *:col-start-1 *:row-start-1">
                        <span aria-hidden="true" className="invisible">
                          Publicar aviso
                        </span>
                        <span>{esperaPunto ? "Afinando el punto…" : buscando ? UBICANDO : "Falta la ubicación"}</span>
                      </span>
                    )}
          </Boton>
        </div>
      </div>
    );
  }

  // --- Paso 3: enviando -----------------------------------------------------

  if (paso === "enviando") {
    const etapas: EtapaFlujo[] = archivo
      ? ["validando", "subiendo_evidencia", "guardando"]
      : ["validando", "guardando"];
    const indiceActual = etapas.indexOf(etapa);

    return (
      <div
        id="paso-reporte"
        tabIndex={-1}
        role="group"
        aria-label="Enviando tu aviso"
        // Alto de una pantalla: el pie, con sus enlaces, no queda donde estaba «Publicar aviso» (V2-209).
        className={`min-h-dvh space-y-4 px-4 outline-none ${entrada}`}
      >
        <p className="text-base text-suave">Publicando tu aviso…</p>
        {/* Region viva: los cambios de etapa se anuncian a quien usa lector de pantalla. */}
        <ol className="space-y-5" role="status" aria-live="polite">
          {etapas.map((e, i) => {
            const hecha = indiceActual > i || etapa === "listo";
            const activa = indiceActual === i && etapa !== "listo";
            const circulo = `grid h-6 w-6 shrink-0 place-items-center rounded-full border text-xs ${
              hecha
                ? "border-exito bg-exito text-sobre-exito"
                : activa
                  ? "border-marca text-marca"
                  : "border-borde text-tenue"
            }`;
            return (
              <li key={e} className="relative flex items-start gap-3">
                {hecha ? (
                  <Crece className={circulo}>
                    <Icono nombre="check" className="h-3.5 w-3.5" />
                  </Crece>
                ) : (
                  <span className={circulo}>{i + 1}</span>
                )}
                <span className={`mt-0.5 text-sm ${activa || hecha ? "text-texto" : "text-tenue"}`}>
                  {TEXTO_ETAPA[e]}
                </span>
                {/* El tramo hasta la etapa siguiente: se llena, de arriba abajo, cuando esta termina. */}
                {i < etapas.length - 1 ? (
                  <span aria-hidden="true" className="absolute -bottom-5 left-3 top-6 w-0.5 -translate-x-1/2 bg-borde">
                    <span
                      className={`block h-full origin-top bg-exito duration-(--dur-media) motion-safe:transition-transform ${hecha ? "" : "scale-y-0"}`}
                    />
                  </span>
                ) : null}
              </li>
            );
          })}
        </ol>
      </div>
    );
  }

  // --- Paso 4: resultado ----------------------------------------------------

  if (paso === "resultado" && resultado) {
    if (!resultado.ok) {
      // Un fallo de red se puede reintentar; un limite anti-Sybil dura minutos, asi que
      // ahi prometer un reintento seria mentir. Lo que sirve en ambos casos es no perder
      // el borrador: volver al paso 2 conserva foto, texto y ubicacion.
      const esFalloTecnico = ["error", "error_interno", "servicio_ocupado", "sin_conexion"].includes(resultado.codigo);
      const esLimite = ["limite_horario", "zona_en_espera", "limite_tasa"].includes(
        resultado.codigo,
      );

      const boton = yaSalio ? "Ver mi aviso" : esFalloTecnico ? "Reintentar" : "Volver a mi aviso";

      return (
        <div
          key="resultado"
          id="paso-reporte"
          tabIndex={-1}
          role="group"
          aria-label={
            yaSalio
              ? "Tu aviso sí salió"
              : esElQueMande
                ? "No sabemos si tu aviso se publicó"
                : "No se publicó el aviso"
          }
          className={`space-y-4 px-4 pt-2 outline-none ${entrada}`}
        >
          {/* Con letra grande van antes del mensaje, que los dejaba fuera de la pantalla, como en la ficha (V2-127).
              Donde solo entra uno por fila, el nombre va al lado del número: así el motivo también asoma. */}
          <section
            aria-label="Si es urgente, llama"
            className="hidden ficha-entera:block apretado:block max-[11rem]:[&_a]:flex-row max-[11rem]:[&_a]:gap-2 max-[11rem]:[&_a]:py-1.5 max-[11rem]:[&_a>span]:mt-0"
          >
            <LlamarEmergencia />
          </section>
          <div role="alert">
            <Aviso tono="alerta" icono="alerta">
              {resultado.mensaje}
            </Aviso>
          </div>
          {esLimite ? (
            <p className="text-base leading-relaxed text-tenue">
              Hay un límite para evitar avisos falsos o repetidos.
            </p>
          ) : null}
          {/* En todos los fallos: ni la espera ni la falta de red impiden llamar. */}
          <section
            className={`space-y-2 ficha-entera:hidden apretado:hidden ${esFalloTecnico ? "" : "mb-2"}`}
            aria-label="Si es urgente, llama"
          >
            <TituloSeccion>Si es urgente, llama ahora</TituloSeccion>
            <LlamarEmergencia />
          </section>
          {!esFalloTecnico ? (
            <p className="text-base leading-relaxed text-tenue">
              La espera es solo para publicar avisos en la app. Una llamada no tiene espera.
            </p>
          ) : null}

          {enDuda ? (
            <FraseConSitio frase={textoDeLaDuda(boton)} otras={otrasFrases(boton)} className="text-suave" />
          ) : null}
          <Boton
            onClick={() => {
              if (yaSalio) return verElQueSalio(yaSalio);
              setResultado(null);
              setPaso("detalle");
              if (porComprobar) {
                if (esFalloTecnico) void mandar(porComprobar);
              } else if (esFalloTecnico) void enviar();
              else if (!esReciente(leidoEn.current, Date.now())) soltarPuntoVencido();
            }}
            inmediato
            className="w-full"
          >
            {boton}
          </Boton>
          {archivo !== null || descripcion.trim() !== "" ? (
            <p className="text-center text-base leading-relaxed text-tenue">
              {archivo !== null && descripcion.trim() !== ""
                ? "Tu foto y lo que escribiste siguen aquí"
                : archivo !== null
                  ? "Tu foto sigue aquí"
                  : "Lo que escribiste sigue aquí"}
              {` aunque cambies de pantalla, hasta por ${DURA_FUERA_MS / 60_000} minutos. Recargar o cerrar la app borra el aviso.`}
            </p>
          ) : null}

          <Boton onClick={reiniciar} variante="secundario" className="w-full">
            Empezar un aviso nuevo
          </Boton>
        </div>
      );
    }

    const { reporte } = resultado;
    const cat = obtenerCategoria(reporte.categoria);
    const soloLocal = reporte.registro.simulado;

    return (
      <div
        key="resultado"
        id="paso-reporte"
        tabIndex={-1}
        role="group"
        aria-label="Tu aviso se guardó"
        className={`space-y-5 px-4 pt-2 outline-none ${entrada}`}
      >
        <CabeceraResultado
          soloLocal={soloLocal}
          zonaNombre={reporte.zonaNombre}
          yaHabiaSalido={resultado.yaHabiaSalido}
        />

        {cat.urgente ? (
          <section className="space-y-2">
            <TituloSeccion>¿Necesitas ayuda ahora?</TituloSeccion>
            <LlamarEmergencia />
          </section>
        ) : null}

        {/* Lo que sigue a publicar, sin bajar: quedaba después de los hospitales y de los datos del aviso. */}
        <FilaBotones>
          <BotonEnlace href={rutaDeAviso(reporte.id)} variante="secundario">
            Ver en el mapa
          </BotonEnlace>
          <Boton onClick={reiniciar} variante="secundario">
            Otro aviso
          </Boton>
        </FilaBotones>

        {cat.urgente ? (
          <section className="space-y-3" aria-label="Más ayuda">
            {/* Al abrirlo sale la tarjeta entera, con su advertencia, sus fuentes y sus licencias (ADR-179). */}
            <details className="group">
              <summary className="tarjeta toque flex cursor-pointer items-center justify-between gap-3 border-tenue px-4 py-2 text-base font-medium text-texto">
                ¿Alguien herido? Hospitales cerca
                <Icono
                  nombre="flecha"
                  className="h-4 w-4 shrink-0 rotate-90 text-suave transition group-open:-rotate-90"
                />
              </summary>
              <div className="desplegado mt-2">
                <HospitalesCercanos />
              </div>
            </details>
            <p className="text-base leading-relaxed text-tenue">
              La app todavía no avisa a la policía ni al serenazgo por ti. Si es urgente, llama al
              105, 116 o 106.
            </p>
          </section>
        ) : null}

        <section>
          <TituloSeccion
            accion={
              reporte.registro.simulado ? (
                <EtiquetaSimulado titulo="Se guardó solo en este teléfono: aún no se comparte con otros vecinos" />
              ) : null
            }
          >
            Tu aviso
          </TituloSeccion>
          <Tarjeta como="div" relleno="ninguno" className="divide-y divide-borde px-4 py-1">
            <Dato etiqueta="Categoría" valor={cat.nombre} />
            {reporte.evidencia ? <Dato etiqueta="Foto" valor="Adjunta" /> : null}
          </Tarjeta>
          {/* El número y el código son para quien audita; el vecino no los necesita a la vista (V2-007). */}
          <Tarjeta como="details" relleno="ninguno" className="mt-2">
            <summary className="toque flex cursor-pointer items-center px-4 text-sm font-semibold text-texto">
              Datos del registro
            </summary>
            <div className="divide-y divide-borde border-t border-borde px-4 py-1">
              <Dato etiqueta="Registro" valor={`n.° ${reporte.registro.secuencia}`} />
              <Dato
                etiqueta="Código del aviso"
                valor={<CodigoCopiable codigo={reporte.contentHash} nombre="el código del aviso" />}
              />
            </div>
          </Tarjeta>
        </section>

        {/* Un reporte que no salió del teléfono no lo puede confirmar nadie. */}
        {soloLocal ? null : (
          <section>
            <TituloSeccion>Confirmaciones</TituloSeccion>
            <Tarjeta como="div">
              <p className="text-base leading-relaxed text-texto">
                {reporte.corroboraciones === 0
                  ? "Todavía nadie lo confirmó."
                  : reporte.corroboraciones === 1
                    ? "1 vecino ya lo confirmó."
                    : `${reporte.corroboraciones} vecinos ya lo confirmaron.`}
              </p>
              <p className="mt-1.5 text-base leading-relaxed text-suave">
                Otro vecino puede confirmarlo si está a menos de{" "}
                {LIMITES_ANTISYBIL.radioCorroboracionM} m del hecho.
              </p>
            </Tarjeta>
          </section>
        )}
      </div>
    );
  }

  return null;
}
