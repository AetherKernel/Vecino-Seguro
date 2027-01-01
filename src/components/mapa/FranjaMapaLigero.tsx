"use client";

import { useEffect, useRef } from "react";
import { Boton } from "@/components/ui/Boton";

const seVe = (e: Element) => e.getClientRects().length > 0;

/**
 * Dice por qué el mapa es el ligero y ofrece el completo. Corto: con letra grande, cada renglón le quita alto al mapa.
 * Está en dos sitios de la pantalla y la hoja de estilos muestra uno.
 */
export function FranjaMapaLigero({ onAbrir, className }: { onAbrir: () => void; className: string }) {
  const boton = useRef<HTMLButtonElement>(null);

  // Al girar el teléfono puede esconderse la copia que tenía el foco: pasa a la que queda a la vista. Según el
  // navegador, para cuando llega `resize` ya lo perdió (`blur`) o todavía lo tiene.
  useEffect(() => {
    const propio = boton.current!;
    const pasarFoco = () => {
      if (!propio.isConnected || seVe(propio)) return;
      const copias = document.querySelectorAll<HTMLElement>("[data-abrir-completo]");
      // Sin mover la página: de eso se ocupa `useAnclaAlGirar`.
      [...copias].find(seVe)?.focus({ preventScroll: true });
    };
    const alCambiar = () => {
      if (document.activeElement === propio) pasarFoco();
    };
    propio.addEventListener("blur", pasarFoco);
    window.addEventListener("resize", alCambiar);
    return () => {
      propio.removeEventListener("blur", pasarFoco);
      window.removeEventListener("resize", alCambiar);
    };
  }, []);

  return (
    <div
      className={`flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-borde px-4 py-2 lg:border-b-0 lg:border-t ${className}`}
    >
      <p className="min-w-[min(100%,9rem)] flex-1 text-base leading-snug text-suave">
        Mapa ligero por tu conexión o ahorro de datos.
      </p>
      <Boton ref={boton} data-abrir-completo="" onClick={onAbrir} variante="secundario" tamano="chico">
        Abrir mapa completo
      </Boton>
    </div>
  );
}
