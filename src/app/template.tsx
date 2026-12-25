"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

/** La última pantalla que se vio. Es `null` en el servidor y hasta terminar la primera carga. */
let anterior: string | null = null;

/** Más que `--dur-media`: al terminar se quita la clase, y lo que llegue después no se funde. */
const FIN_MS = 300;

/**
 * Entrada corta al cambiar de pantalla (ADR-137). Next monta una plantilla nueva en cada ruta; el
 * efecto es CSS (`.pantalla-entra`). La primera carga no lleva la clase: su HTML se ve sin JavaScript.
 */
export default function Plantilla({ children }: { children: ReactNode }) {
  const ruta = usePathname();
  const [entra, setEntra] = useState(() => anterior !== null && anterior !== ruta);

  useEffect(() => {
    anterior = ruta;
    const fin = setTimeout(() => setEntra(false), FIN_MS);
    return () => clearTimeout(fin);
  }, [ruta]);

  // `contents`: el envoltorio no ocupa lugar ni cambia la posición de nada.
  return <div className={entra ? "contents pantalla-entra" : "contents"}>{children}</div>;
}
