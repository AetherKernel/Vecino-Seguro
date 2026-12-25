"use client";

import { useEffect, useState } from "react";
import { Boton } from "@/components/ui/Boton";
import { abreviarHash } from "@/lib/formato";

/** Un código cortado al medio con su botón: se ve corto y se copia entero. */
export function CodigoCopiable({ codigo, nombre }: { codigo: string; nombre: string }) {
  const [estado, setEstado] = useState<"quieto" | "copiado" | "a_mano">("quieto");
  /** Cada toque escribe un mensaje nuevo: si copiar falla dos veces, el lector de pantalla lo repite. */
  const [toques, setToques] = useState(0);

  useEffect(() => {
    if (estado !== "copiado") return;
    const reloj = setTimeout(() => setEstado("quieto"), 2_000);
    return () => clearTimeout(reloj);
  }, [estado, toques]);

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(codigo);
      setEstado("copiado");
    } catch {
      // Sin permiso para copiar: el código entero queda a la vista para copiarlo a mano.
      setEstado("a_mano");
    }
    setToques((n) => n + 1);
  };

  return (
    <span className="flex flex-wrap items-center justify-end gap-x-2">
      <span className="min-w-0 select-all font-mono text-xs [overflow-wrap:anywhere]">
        {estado === "a_mano" ? codigo : abreviarHash(codigo)}
      </span>
      <Boton variante="texto" onClick={() => void copiar()} aria-label={`Copiar ${nombre}`}>
        {estado === "copiado" ? "Copiado" : "Copiar"}
      </Boton>
      <span role="status" className={estado === "a_mano" ? "w-full text-base" : "sr-only"}>
        <span key={toques}>
          {estado === "copiado"
            ? "Código copiado."
            : estado === "a_mano"
              ? "No se pudo copiar solo. Mantén presionado el código para copiarlo."
              : null}
        </span>
      </span>
    </span>
  );
}
