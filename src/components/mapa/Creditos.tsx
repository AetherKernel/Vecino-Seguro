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
const corridos = (x: number) => `left:min(${x}px, calc(100% - 208px));right:64px;width:fit-content;`;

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

/** Lo que no cambia al deslizar la página. */
interface Fijo {
  filtros: number;
  tope: number;
  pastillas: Hueco[];
}

function medirFijo(contenedor: HTMLElement, filtros: HTMLElement | null): Fijo {
  const mapa = contenedor.getBoundingClientRect();
  const barra = document.querySelector("[data-barra]")?.getBoundingClientRect();
  // De lado (teléfono echado, escritorio) empieza arriba y no tapa el mapa. «Reportar» sobresale de la de abajo.
  const reportar = document.querySelector("[data-barra] [data-reportar]")?.getBoundingClientRect();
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
    filtros: filtros?.offsetHeight ?? 0,
    tope: barra && barra.top > 0 ? Math.min(barra.top, reportar?.top ?? barra.top) : window.innerHeight,
    pastillas,
  };
}

/**
 * Pone los créditos o la «i» en su sitio, y dice si los créditos completos se leen enteros. Escribe el estilo en el
 * elemento, sin pasar por React: al deslizar la página cambia en cada cuadro, y volver a dibujar el mapa no cabe en
 * uno en un teléfono lento. Así queda puesto antes de que se pinte.
 */
function useSitio(
  raiz: RefObject<HTMLElement | null>,
  contenedor: HTMLElement,
  filtros: RefObject<HTMLElement | null>,
  familiares: readonly Punto[],
  plegados: boolean,
): boolean {
  const [enteros, setEnteros] = useState(false);
  const fijo = useRef<Fijo>({ filtros: 0, tope: 0, pastillas: [] });
  // Abiertos no se corren por la gente: el enlace que se va a tocar no se mueve. Se quedan donde estaba la «i».
  const puesto = useRef<LugarDeLaI>({ x: 0, fila: 0 });
  const escrito = useRef("");

  const colocar = useCallback(() => {
    const caja = raiz.current!;
    const mapa = contenedor.getBoundingClientRect();
    if (mapa.width === 0) return setEnteros(false);
    const { pastillas, ...resto } = fijo.current;
    const pantalla = { arriba: mapa.top, abajo: mapa.bottom, ...resto };
    const medida = { ancho: mapa.width, alto: mapa.height };
    const abiertos = sobreLaBarra(pantalla, ALTO_ABIERTOS_PX);
    setEnteros(abiertos.entero || nuncaCaben(pantalla));
    let estilo: string;
    if (plegados) {
      const { sube } = sobreLaBarra(pantalla, 44);
      const lugar = lugarDeLaI(familiares, medida, sube, pastillas);
      // Abiertos tapan la pastilla, no la rodean.
      puesto.current = lugarDeLaI(familiares, medida, abiertos.sube);
      estilo = `left:${lugar.x}px;bottom:${sube + lugar.fila}px;`;
    } else {
      const { x, fila } = puesto.current;
      // Lo que tapa la barra queda como relleno: así el fondo llega al borde y se cuenta como tapado.
      estilo = `bottom:${fila}px;padding-bottom:${abiertos.sube}px;${abiertos.sube > 0 ? "z-index:1105;" : ""}${
        x > 0 || abiertos.sube > 0 ? corridos(x) : `left:0;max-width:${ANCHO_EN_LA_ESQUINA};`
      }`;
    }
    if (estilo !== escrito.current) {
      escrito.current = estilo;
      caja.style.cssText = estilo;
    }
    // Una pastilla puede aparecer con los créditos ya abiertos: se esconde ella, los enlaces no se mueven.
    const pisa = (p: Hueco) =>
      p.y0 < puesto.current.fila + caja.offsetHeight &&
      p.x1 > caja.offsetLeft &&
      p.x0 < caja.offsetLeft + caja.offsetWidth;
    caja.toggleAttribute("data-sobre-pastilla", !plegados && (abiertos.sube > 0 || pastillas.some(pisa)));
    // Tocar la brújula no debe abrir un enlace: se esconde mientras la tapan.
    const b = plegados ? null : contenedor.closest(".recuadro-mapa")?.querySelector("[data-brujula]")?.getBoundingClientRect();
    const c = caja.getBoundingClientRect();
    caja.toggleAttribute("data-sobre-brujula", b != null && b.bottom > c.top && b.top < c.bottom && b.left < c.right);
  }, [raiz, contenedor, familiares, plegados]);

  const ultimo = useRef(colocar);
  useLayoutEffect(() => {
    ultimo.current = colocar;
    colocar();
  }, [colocar]);

  // Lo fijo se vuelve a medir cuando algo cambia de tamaño o aparece o se va una pastilla.
  useLayoutEffect(() => {
    const vistas = new Set<Element>();
    const alDeslizar = () => ultimo.current();
    const medir = () => {
      fijo.current = medirFijo(contenedor, filtros.current);
      ultimo.current();
    };
    const tamanos = new ResizeObserver(medir);
    const recuadro = contenedor.closest(".recuadro-mapa");
    const vigilarPastillas = () => {
      for (const e of vistas) if (!e.isConnected && vistas.delete(e)) tamanos.unobserve(e);
      for (const e of recuadro?.querySelectorAll("[data-pastilla]") ?? []) {
        if (!vistas.has(e)) {
          vistas.add(e);
          tamanos.observe(e);
        }
      }
      medir();
    };
    // El cuerpo cambia de alto cuando sobre el mapa aparece o se va una frase, y el mapa baja o sube.
    for (const e of [contenedor, filtros.current, document.body, document.querySelector("[data-barra]")]) {
      if (e) tamanos.observe(e);
    }
    const cambios = new MutationObserver(vigilarPastillas);
    for (const e of recuadro ? [recuadro, ...recuadro.querySelectorAll("[data-pastillas]")] : []) {
      cambios.observe(e, { childList: true });
    }
    vigilarPastillas();
    window.addEventListener("scroll", alDeslizar, { passive: true });
    window.addEventListener("resize", medir);
    return () => {
      tamanos.disconnect();
      cambios.disconnect();
      window.removeEventListener("scroll", alDeslizar);
      window.removeEventListener("resize", medir);
    };
  }, [contenedor, filtros]);
  return enteros;
}

/** Con la página en movimiento, mover la cámara redibujaría el mapa entero: se avisa cuando lleva esto quieta. */
const ESPERA_ALTO_MS = 150;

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
  const enteros = useSitio(raiz, contenedor, filtros, familiares, plegados);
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
    let espera: ReturnType<typeof setTimeout> | undefined;
    const avisar = () => {
      espera = undefined;
      medir();
    };
    const esperar = () => {
      clearTimeout(espera);
      espera = setTimeout(avisar, ESPERA_ALTO_MS);
    };
    const alDeslizar = () => {
      if (espera !== undefined) esperar();
    };
    const observador = new ResizeObserver(esperar);
    window.addEventListener("scroll", alDeslizar, { passive: true });
    // Con el relleno: es lo que suben para no quedar bajo la barra.
    observador.observe(raiz.current!, { box: "border-box" });
    return () => {
      clearTimeout(espera);
      observador.disconnect();
      window.removeEventListener("scroll", alDeslizar);
    };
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
      onBlur={(ev) => {
        if (!ev.currentTarget.contains(ev.relatedTarget)) pasar("sale-el-foco");
      }}
      className={`creditos-mapa absolute flex items-end ${plegados ? "" : "bg-superficie"} ${className}`}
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
