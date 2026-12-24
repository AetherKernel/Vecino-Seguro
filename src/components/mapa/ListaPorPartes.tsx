"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Boton } from "@/components/ui/Boton";
import { textoVerMas } from "@/lib/mapa/partes";

/**
 * Una lista larga por partes (V2-056): primero unos pocos y «Ver más» para el resto. Para que vuelva
 * a empezar al cambiar un filtro, quien la usa le cambia la `key`.
 */
export function ListaPorPartes<T extends { id: string }>({
  elementos,
  porParte,
  dibujar,
}: {
  elementos: readonly T[];
  porParte: number;
  dibujar: (elemento: T) => ReactNode;
}) {
  const [tope, setTope] = useState(porParte);
  const lista = useRef<HTMLUListElement>(null);
  const porEnfocar = useRef<number | null>(null);

  // Al ver más, el foco va al primero nuevo: si no, con teclado o lector de pantalla habría que
  // volver atrás, y con la última parte el botón desaparece y el foco se perdería.
  useEffect(() => {
    const indice = porEnfocar.current;
    if (indice === null) return;
    porEnfocar.current = null;
    (lista.current?.children[indice] as HTMLElement | undefined)?.focus({ preventScroll: true });
  }, [tope]);

  const verMas = textoVerMas(elementos.length, tope, porParte);
  return (
    <>
      <ul ref={lista} className="space-y-2">
        {elementos.slice(0, tope).map((e) => (
          <li key={e.id} tabIndex={-1}>
            {dibujar(e)}
          </li>
        ))}
      </ul>
      {verMas ? (
        <Boton
          variante="secundario"
          className="w-full"
          onClick={() => {
            porEnfocar.current = tope;
            setTope(tope + porParte);
          }}
        >
          {verMas}
        </Boton>
      ) : null}
    </>
  );
}
