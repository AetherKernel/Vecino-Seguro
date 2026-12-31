"use client";

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { Icono } from "@/components/ui/Icono";
import {
  altoDeCreditos,
  CREDITOS_A_LA_VISTA_MS,
  pasarCreditos,
  type EstadoCreditos,
  type HechoCreditos,
  type LugarDeLaI,
} from "@/lib/mapa/creditos";

/**
 * Abiertos desde una «i» que se corrió por un familiar: siguen hacia la derecha, sin llegar al botón de ubicación.
 * Con menos de 100 px no entra ni el nombre más largo: la «i» retrocede lo que haga falta.
 */
const corridos = (x: number) => ({ left: `min(${x}px, calc(100% - 208px))`, right: 64, width: "fit-content" });

/** Todo el ancho desde 360 px, donde entran en un renglón. Con menos van en dos, y el de arriba no llega al botón de ubicación. */
const ANCHO_EN_LA_ESQUINA = "min(100%, max(100% - 64px, (100% - 359px) * 1000))";

/** Las teclas con las que los dos mapas se mueven y se acercan. */
const TECLAS_DEL_MAPA = /^(Arrow(Up|Down|Left|Right)|[+=_-])$/;

/** Lo que cada mapa sabe de sus créditos: cuánto tapan y dónde cabe la «i». */
export function useCreditos() {
  const [alto, onAlto] = useState(0);
  const [lugar, setLugar] = useState<LugarDeLaI>({ x: 0, abajo: 0 });
  const onLugar = useCallback(
    (l: LugarDeLaI) => setLugar((previo) => (previo.x === l.x && previo.abajo === l.abajo ? previo : l)),
    [],
  );
  return { alto, onAlto, lugar, onLugar };
}

/**
 * Los créditos de los dos mapas (ADR-174). Abren completos y se pliegan en un botón «i» a los 5 s, o en cuanto la
 * persona mueve, acerca o toca el mapa. El texto y los enlaces los pone cada biblioteca con `poner`: si cambia la
 * fuente del mapa, cambian solos.
 */
export function Creditos({
  contenedor,
  activo,
  lugar,
  poner,
  onAlto,
  className,
}: {
  /** El recuadro del mapa: tocarlo los pliega. */
  contenedor: HTMLElement;
  /** El mapa ya se dibujó: desde ahí corre el tiempo. */
  activo: boolean;
  lugar: LugarDeLaI;
  /** Mete los créditos de la biblioteca en `hueco`; devuelve cómo quitarlos. */
  poner: (hueco: HTMLElement) => () => void;
  /** Cuánto tapan, cada vez que cambia. */
  onAlto: (px: number) => void;
  className: string;
}) {
  const id = useId();
  const raiz = useRef<HTMLDivElement>(null);
  const hueco = useRef<HTMLDivElement>(null);
  const boton = useRef<HTMLButtonElement>(null);
  const [estado, setEstado] = useState<EstadoCreditos>("al-abrir");
  const plegados = estado === "plegados";
  // Abiertos no se corren: el enlace que se va a tocar no se mueve.
  const [puesto, setPuesto] = useState<LugarDeLaI>({ x: 0, abajo: 0 });
  if (plegados && (puesto.x !== lugar.x || puesto.abajo !== lugar.abajo)) setPuesto(lugar);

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
    observador.observe(raiz.current!);
    return () => observador.disconnect();
  }, [contenedor, onAlto, plegados]);

  useEffect(() => {
    if (!activo || estado !== "al-abrir") return;
    let reloj: ReturnType<typeof setTimeout> | undefined;
    // Detrás de los Términos el mapa mide 0×0, y en otra pestaña del navegador nadie lo ve: ahí no corre.
    const mirar = () => {
      const seVe = contenedor.clientWidth > 0 && document.visibilityState === "visible";
      if (seVe) reloj ??= setTimeout(() => pasar("tiempo"), CREDITOS_A_LA_VISTA_MS);
      else {
        clearTimeout(reloj);
        reloj = undefined;
      }
    };
    mirar();
    const observador = new ResizeObserver(mirar);
    observador.observe(contenedor);
    document.addEventListener("visibilitychange", mirar);
    return () => {
      clearTimeout(reloj);
      observador.disconnect();
      document.removeEventListener("visibilitychange", mirar);
    };
  }, [activo, contenedor, estado, pasar]);

  useEffect(() => {
    if (!activo) return;
    const tocar = (ev: Event) => {
      if (raiz.current?.contains(ev.target as Node)) return;
      if (ev instanceof KeyboardEvent && !TECLAS_DEL_MAPA.test(ev.key)) return;
      pasar("mapa");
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
      style={{ bottom: puesto.abajo, ...(plegados || puesto.x === 0 ? { left: puesto.x, maxWidth: ANCHO_EN_LA_ESQUINA } : corridos(puesto.x)) }}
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
