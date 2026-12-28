"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { ladoDeEntrada } from "@/lib/pestanas";

/** La última pantalla que se vio. Es `null` en el servidor y hasta terminar la primera carga. */
let anterior: string | null = null;

/** Si el navegador ya deslizó la pantalla, como al volver con el dedo en un iPhone: no se repite. */
let yaSeMovio = false;
// Aquí y no en un efecto: hay que saberlo antes que Next, que al recibir este aviso ya dibuja la pantalla.
if (typeof window !== "undefined") {
  window.addEventListener("popstate", (e) => {
    // Cerrar un aviso del Mapa también es volver, pero no cambia de pantalla (ADR-150).
    yaSeMovio = e.hasUAVisualTransition && window.location.pathname !== anterior;
  });
}

/** Más que toda la entrada, con su escalonado: al quitar la clase, lo que llegue después aparece sin moverse. */
const FIN_MS = 500;

/**
 * Entrada al cambiar de pantalla (ADR-137, ADR-143). Next monta una plantilla nueva en cada ruta; el
 * efecto es CSS (`.pantalla-entra`), así que no espera a Motion ni se traba mientras la pantalla se
 * monta. La primera carga no lleva la clase: su HTML se ve sin JavaScript.
 */
export default function Plantilla({ children }: { children: ReactNode }) {
  const ruta = usePathname();
  // Por qué lado entra. `null` cuando no entra: en la primera carga y al terminar.
  const [lado, setLado] = useState(() =>
    anterior !== null && anterior !== ruta && !yaSeMovio ? ladoDeEntrada(anterior, ruta) : null,
  );

  useEffect(() => {
    anterior = ruta;
    yaSeMovio = false;
    let fin: ReturnType<typeof setTimeout> | undefined;
    // Se cuenta desde el primer cuadro: si montar la pantalla tarda, la entrada no se corta a medias.
    const cuadro = requestAnimationFrame(() => {
      fin = setTimeout(() => setLado(null), FIN_MS);
    });
    return () => {
      cancelAnimationFrame(cuadro);
      clearTimeout(fin);
    };
  }, [ruta]);

  // `contents`: el envoltorio no ocupa lugar ni cambia la posición de nada.
  return (
    <div
      className={lado === null ? "contents" : "contents pantalla-entra"}
      style={lado === null ? undefined : ({ "--lado": lado } as CSSProperties)}
    >
      {children}
    </div>
  );
}
