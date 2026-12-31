"use client";

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { Icono } from "@/components/ui/Icono";
import {
  ALTO_ABIERTOS_PX,
  altoDeCreditos,
  CREDITOS_A_LA_VISTA_MS,
  lugarDeLaI,
  nuncaCaben,
  pasarCreditos,
  sobreLaBarra,
  type EstadoCreditos,
  type HechoCreditos,
  type Hueco,
  type LugarDeLaI,
} from "@/lib/mapa/creditos";

/**
 * Abiertos desde una «i» que se corrió por un familiar, o subidos por la barra: no llegan al botón de ubicación.
 * Con menos de 100 px no entra ni el nombre más largo: la «i» retrocede lo que haga falta.
 */
const corridos = (x: number) => ({ left: `min(${x}px, calc(100% - 208px))`, right: 64, width: "fit-content" });

/** Todo el ancho desde 360 px, donde entran en un renglón. Con menos van en dos, y el de arriba no llega al botón de ubicación. */
const ANCHO_EN_LA_ESQUINA = "min(100%, max(100% - 64px, (100% - 359px) * 1000))";

/** Las teclas con las que los dos mapas se mueven y se acercan. */
const TECLAS_DEL_MAPA = /^(Arrow(Up|Down|Left|Right)|[+=_-])$/;

interface Punto {
  x: number;
  y: number;
}

/** Lo que la pantalla y cada mapa le dan a `Creditos`. */
export interface DatosDeCreditos {
  /** Los filtros que van encima del mapa. */
  filtros: RefObject<HTMLElement | null>;
  /** Dónde cae cada familiar, en px desde la esquina de arriba del mapa. */
  familiares: readonly Punto[];
  /** Cuánto tapan los créditos, cada vez que cambia. */
  onAlto: (px: number) => void;
}

/** Lo que cada mapa sabe de sus créditos: cuánto tapan y dónde caen los familiares que la «i» no puede tapar. */
export function useCreditos() {
  const [alto, onAlto] = useState(0);
  const [familiares, setFamiliares] = useState<readonly Punto[]>([]);
  const onFamiliares = useCallback((puntos: readonly Punto[]) => {
    const texto = (l: readonly Punto[]) => l.map((p) => `${p.x},${p.y}`).join();
    setFamiliares((previos) => (texto(previos) === texto(puntos) ? previos : puntos));
  }, []);
  return { alto, onAlto, familiares, onFamiliares };
}

/** Lo que tapa el mapa y lo que lo rodea, medido. */
interface Entorno {
  ancho: number;
  alto: number;
  /** Cuánto suben los créditos abiertos y la «i» para quedar sobre la barra de la app. */
  subeAbiertos: number;
  subeI: number;
  /** Los créditos completos se leen enteros. */
  enteros: boolean;
  pastillas: Hueco[];
}

const SIN_MEDIR: Entorno = { ancho: 0, alto: 0, subeAbiertos: 0, subeI: 0, enteros: false, pastillas: [] };

function medirEntorno(contenedor: HTMLElement, filtros: HTMLElement | null): Entorno {
  const mapa = contenedor.getBoundingClientRect();
  if (mapa.width === 0) return SIN_MEDIR;
  const barra = document.querySelector("[data-barra]")?.getBoundingClientRect();
  // De lado (teléfono echado, escritorio) empieza arriba y no tapa el mapa. «Reportar» sobresale de la de abajo.
  const reportar = document.querySelector("[data-barra] [data-reportar]")?.getBoundingClientRect();
  const tope = barra && barra.top > 0 ? Math.min(barra.top, reportar?.top ?? barra.top) : window.innerHeight;
  const pantalla = { arriba: mapa.top, abajo: mapa.bottom, filtros: filtros?.offsetHeight ?? 0, tope };
  const abiertos = sobreLaBarra(pantalla, ALTO_ABIERTOS_PX);
  const pastillas = [...(contenedor.closest(".recuadro-mapa")?.querySelectorAll("[data-pastilla]") ?? [])]
    .map((e) => e.getBoundingClientRect())
    .filter((r) => r.width > 0)
    .map((r) => ({
      x0: r.left - mapa.left,
      x1: r.right - mapa.left,
      y0: mapa.bottom - r.bottom,
      y1: mapa.bottom - r.top,
    }));
  return {
    ancho: mapa.width,
    alto: mapa.height,
    subeAbiertos: abiertos.sube,
    subeI: sobreLaBarra(pantalla, 44).sube,
    enteros: abiertos.entero || nuncaCaben(pantalla),
    pastillas,
  };
}

/** Se vuelve a medir cuando la página se desplaza, algo cambia de tamaño o aparece o se va una pastilla. */
function useEntorno(contenedor: HTMLElement, filtros: RefObject<HTMLElement | null>): Entorno {
  const [entorno, setEntorno] = useState(SIN_MEDIR);
  useLayoutEffect(() => {
    let cuadro = 0;
    const vistas = new Set<Element>();
    const medir = () => {
      cuadro = 0;
      const nuevo = medirEntorno(contenedor, filtros.current);
      setEntorno((previo) => (JSON.stringify(previo) === JSON.stringify(nuevo) ? previo : nuevo));
    };
    const pedir = () => void (cuadro ||= requestAnimationFrame(medir));
    const tamanos = new ResizeObserver(pedir);
    const recuadro = contenedor.closest(".recuadro-mapa");
    const vigilarPastillas = () => {
      for (const e of vistas) if (!e.isConnected && vistas.delete(e)) tamanos.unobserve(e);
      for (const e of recuadro?.querySelectorAll("[data-pastilla]") ?? []) {
        if (!vistas.has(e)) {
          vistas.add(e);
          tamanos.observe(e);
        }
      }
      pedir();
    };
    // El cuerpo cambia de alto cuando sobre el mapa aparece o se va una frase, y el mapa baja o sube.
    for (const e of [contenedor, filtros.current, document.body, document.querySelector("[data-barra]")]) {
      if (e) tamanos.observe(e);
    }
    const cambios = new MutationObserver(vigilarPastillas);
    for (const e of recuadro ? [recuadro, ...recuadro.querySelectorAll("[data-pastillas]")] : []) {
      cambios.observe(e, { childList: true });
    }
    medir();
    vigilarPastillas();
    window.addEventListener("scroll", pedir, { passive: true });
    window.addEventListener("resize", pedir);
    return () => {
      cancelAnimationFrame(cuadro);
      tamanos.disconnect();
      cambios.disconnect();
      window.removeEventListener("scroll", pedir);
      window.removeEventListener("resize", pedir);
    };
  }, [contenedor, filtros]);
  return entorno;
}

/**
 * Los créditos de los dos mapas (ADR-174). Abren completos y se pliegan en un botón «i» a los 5 s, o en cuanto la
 * persona mueve, acerca o toca el mapa: siempre después de leerse enteros, así que ni la barra de la app ni «Reportar»
 * los tapan. El texto y los enlaces los pone cada biblioteca con `poner`: si cambia la
 * fuente del mapa, cambian solos.
 */
export function Creditos({
  contenedor,
  activo,
  filtros,
  familiares,
  poner,
  onAlto,
  className,
}: DatosDeCreditos & {
  /** El recuadro del mapa: tocarlo los pliega. */
  contenedor: HTMLElement;
  /** El mapa ya se dibujó: desde ahí corre el tiempo. */
  activo: boolean;
  /** Mete los créditos de la biblioteca en `hueco`; devuelve cómo quitarlos. */
  poner: (hueco: HTMLElement) => () => void;
  className: string;
}) {
  const id = useId();
  const raiz = useRef<HTMLDivElement>(null);
  const hueco = useRef<HTMLDivElement>(null);
  const boton = useRef<HTMLButtonElement>(null);
  const [estado, setEstado] = useState<EstadoCreditos>("al-abrir");
  const plegados = estado === "plegados";
  const entorno = useEntorno(contenedor, filtros);
  const { enteros, subeAbiertos, subeI } = entorno;
  const lugar = lugarDeLaI(familiares, entorno, subeI, entorno.pastillas);
  // Abiertos tapan la pastilla, no la rodean. Y no se corren por la gente: el enlace que se va a tocar no se mueve.
  const [puesto, setPuesto] = useState<LugarDeLaI>({ x: 0, fila: 0 });
  const siAbren = lugarDeLaI(familiares, entorno, subeAbiertos);
  if (plegados && (puesto.x !== siAbren.x || puesto.fila !== siAbren.fila)) setPuesto(siAbren);
  const alAbrirSinVerse = useRef(false);
  alAbrirSinVerse.current = estado === "al-abrir" && !enteros;

  const pasar = useCallback((hecho: HechoCreditos) => {
    // El foco que deja un toque no cuenta: la persona ya está en otra cosa.
    const focoDentro = raiz.current?.querySelector(":focus-visible") != null;
    setEstado((e) => pasarCreditos(e, hecho, focoDentro));
  }, []);

  useLayoutEffect(() => poner(hueco.current!), [poner]);

  useLayoutEffect(() => {
    // Un enlace que se esconde con el foco lo deja en el botón, no al principio de la página.
    if (plegados && hueco.current!.contains(document.activeElement)) boton.current!.focus({ preventScroll: true });
  }, [plegados]);

  useLayoutEffect(() => {
    const medir = () => onAlto(altoDeCreditos(contenedor));
    medir();
    const observador = new ResizeObserver(medir);
    // Con el relleno: es lo que suben para no quedar bajo la barra.
    observador.observe(raiz.current!, { box: "border-box" });
    return () => observador.disconnect();
  }, [contenedor, onAlto, plegados]);

  useEffect(() => {
    if (!activo || estado !== "al-abrir" || !enteros) return;
    let reloj: ReturnType<typeof setTimeout> | undefined;
    // En otra pestaña del navegador nadie los ve: ahí no corre. Detrás de los Términos el mapa mide 0×0: no están enteros.
    const mirar = () => {
      if (document.visibilityState === "visible") reloj ??= setTimeout(() => pasar("tiempo"), CREDITOS_A_LA_VISTA_MS);
      else {
        clearTimeout(reloj);
        reloj = undefined;
      }
    };
    mirar();
    document.addEventListener("visibilitychange", mirar);
    return () => {
      clearTimeout(reloj);
      document.removeEventListener("visibilitychange", mirar);
    };
  }, [activo, enteros, estado, pasar]);

  useEffect(() => {
    if (!activo) return;
    const tocar = (ev: Event) => {
      if (raiz.current?.contains(ev.target as Node)) return;
      if (ev instanceof KeyboardEvent && !TECLAS_DEL_MAPA.test(ev.key)) return;
      if (!alAbrirSinVerse.current) pasar("mapa");
    };
    // `click` es para + y − con el teclado. En captura: el mapa puede detener el evento.
    const hechos = ["pointerdown", "wheel", "click", "keydown"] as const;
    for (const h of hechos) contenedor.addEventListener(h, tocar, { capture: true, passive: true });
    return () => {
      for (const h of hechos) contenedor.removeEventListener(h, tocar, { capture: true });
    };
  }, [activo, contenedor, pasar]);

  return (
    <div
      ref={raiz}
      data-creditos={plegados ? "plegados" : "abiertos"}
      data-subidos={!plegados && subeAbiertos > 0 ? "" : undefined}
      onBlur={(ev) => {
        if (!ev.currentTarget.contains(ev.relatedTarget)) pasar("sale-el-foco");
      }}
      className={`creditos-mapa absolute flex items-end ${plegados ? "" : "bg-superficie"} ${!plegados && subeAbiertos > 0 ? "z-[1105]" : className}`}
      style={
        plegados
          ? { left: lugar.x, bottom: subeI + lugar.fila }
          : {
              bottom: puesto.fila,
              // Lo que tapa la barra queda como relleno: así el fondo llega al borde y se cuenta como tapado.
              paddingBottom: subeAbiertos,
              ...(puesto.x > 0 || subeAbiertos > 0 ? corridos(puesto.x) : { left: 0, maxWidth: ANCHO_EN_LA_ESQUINA }),
            }
      }
    >
      <button
        ref={boton}
        type="button"
        aria-label="Créditos del mapa"
        aria-expanded={!plegados}
        aria-controls={id}
        onClick={() => pasar("boton")}
        className="toque grid shrink-0 place-items-center text-texto focus-visible:-outline-offset-2!"
      >
        <span className="grid h-[28px] w-[28px] place-items-center rounded-full border border-tenue bg-superficie shadow-lg">
          <Icono nombre="info" className="h-[20px] w-[20px]" />
        </span>
      </button>
      <div ref={hueco} id={id} hidden={plegados} className="desplegado min-w-0" />
    </div>
  );
}
