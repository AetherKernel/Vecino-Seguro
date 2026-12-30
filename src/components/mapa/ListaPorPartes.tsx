"use client";

import { AnimatePresence, usePresenceData } from "motion/react";
import * as m from "motion/react-m";
import {
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type SyntheticEvent,
} from "react";
import { useEntrada, useMovimiento } from "@/components/movimiento/ProveedorMovimiento";
import { useAlSalir } from "@/components/movimiento/useAlSalir";
import { Boton } from "@/components/ui/Boton";
import { useSinToqueRepetido } from "@/components/ui/useSinToqueRepetido";
import { textoVerMas, topeConFila } from "@/lib/mapa/partes";
import { TRANSICION_LISTA, TRANSICION_SALIDA } from "@/lib/movimiento";

/** La fila donde pasó algo dentro de la lista. */
const filaDe = (e: SyntheticEvent) => (e.target as Element).closest<HTMLElement>("[data-fila]")?.dataset.fila ?? null;

/**
 * Una lista larga por partes (V2-056): primero unos pocos y «Ver más» para el resto. Con otro `reinicio`
 * (un filtro) vuelve a la primera parte sin volver a montarse: lo que se va se funde, lo que queda se corre
 * a su sitio y lo nuevo aparece, todo en 180 ms. Solo la primera parte se mueve así, haya las filas que haya.
 */
export function ListaPorPartes<T extends { id: string }>({
  elementos,
  porParte,
  dibujar,
  reinicio = "",
  aLaVista = null,
  onSenalar,
  filas = 0,
  onFilas,
  onVerMas,
}: {
  elementos: readonly T[];
  porParte: number;
  dibujar: (elemento: T) => ReactNode;
  reinicio?: string;
  /** Al recibir uno, se muestran las partes que hagan falta para que su fila exista. */
  aLaVista?: string | null;
  /** La fila bajo el ratón o con el foco del teclado; `null` al salir. Con el dedo no avisa. */
  onSenalar?: (id: string | null) => void;
  /** Cuántas filas había la última vez, al volver de otra pantalla. */
  filas?: number;
  /** Cuántas filas se están mostrando. */
  onFilas?: (cuantas: number) => void;
  /** Se tocó «Ver más»: cuántas filas quedan a la vista. */
  onVerMas?: (cuantas: number) => void;
}) {
  const [parte, setParte] = useState({ reinicio, aLaVista, tope: Math.max(porParte, filas) });
  if (parte.reinicio !== reinicio || parte.aLaVista !== aLaVista) {
    const tope = parte.reinicio === reinicio ? parte.tope : porParte;
    const indice = parte.aLaVista === aLaVista ? -1 : elementos.findIndex((e) => e.id === aLaVista);
    setParte({ reinicio, aLaVista, tope: topeConFila(tope, indice, porParte) });
  }
  const { tope } = parte;
  // Las filas nuevas salen donde estaba «Ver más»: su toque doble abría una que nadie eligió (V2-100).
  useSinToqueRepetido(tope);
  useEffect(() => onFilas?.(tope), [onFilas, tope]);
  const lista = useRef<HTMLUListElement>(null);
  const porEnfocar = useRef<string | null>(null);

  // Al ver más, el foco va al primero nuevo: si no, con teclado o lector de pantalla habría que
  // volver atrás, y con la última parte el botón desaparece y el foco se perdería.
  useEffect(() => {
    const id = porEnfocar.current;
    if (id === null) return;
    porEnfocar.current = null;
    const filas = Array.from(lista.current?.children ?? []) as HTMLElement[];
    filas.find((f) => f.dataset.fila === id)?.focus({ preventScroll: true });
  }, [tope]);

  const verMas = textoVerMas(elementos.length, tope, porParte);
  return (
    <>
      <ul
        ref={lista}
        // `relative`: lo que se va queda en el sitio donde estaba. Con `gap` y no márgenes, no deja hueco.
        className="relative flex flex-col gap-2"
        onPointerOver={onSenalar && ((e) => e.pointerType === "mouse" && onSenalar(filaDe(e)))}
        onPointerLeave={onSenalar && (() => onSenalar(null))}
        onFocus={onSenalar && ((e) => e.target.matches(":focus-visible") && onSenalar(filaDe(e)))}
        onBlur={onSenalar && (() => onSenalar(null))}
      >
        <AnimatePresence initial={false} custom={reinicio}>
          {elementos.slice(0, porParte).map((e) => (
            <Fila key={e.id} id={e.id} reinicio={reinicio}>
              {dibujar(e)}
            </Fila>
          ))}
        </AnimatePresence>
        {elementos.slice(porParte, tope).map((e, i) => (
          <li
            key={e.id}
            data-fila={e.id}
            tabIndex={-1}
            className={`scroll-my-4 ${i >= tope - 2 * porParte ? "aparecer" : ""}`}
            style={{ animationDuration: "var(--dur-lista)" }}
          >
            {dibujar(e)}
          </li>
        ))}
      </ul>
      {verMas ? (
        <Boton
          variante="secundario"
          className="w-full"
          onClick={() => {
            porEnfocar.current = elementos[tope]?.id ?? null;
            setParte({ ...parte, tope: tope + porParte });
            onVerMas?.(Math.min(tope + porParte, elementos.length));
          }}
        >
          {verMas}
        </Boton>
      ) : null}
    </>
  );
}

/** Una fila de la primera parte. Los avisos que llegan o se van solos no mueven lo que se está leyendo. */
function Fila({
  id,
  reinicio,
  children,
}: {
  id: string;
  reinicio: string;
  children: ReactNode;
}) {
  const mueve = useMovimiento();
  // La fila que se va conserva su último `reinicio`: si es el de ahora, no la quitó un filtro y se va sin más.
  const ahora: unknown = usePresenceData();
  return (
    <m.li
      {...useAlSalir<HTMLLIElement>()}
      data-fila={id}
      tabIndex={-1}
      layout="position"
      layoutDependency={reinicio}
      // Solo la opacidad: la lleva el navegador y no ocupa el hilo que está moviendo las demás.
      initial={useEntrada({ opacity: 0 })}
      animate={{ opacity: 1, transition: TRANSICION_LISTA }}
      exit={mueve && ahora !== reinicio ? { opacity: 0, transition: TRANSICION_SALIDA } : undefined}
      transition={{ layout: TRANSICION_LISTA }}
      className="scroll-my-4"
    >
      {children}
    </m.li>
  );
}
