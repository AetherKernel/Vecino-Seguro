"use client";

import { useEffect, useState } from "react";
import { Boton } from "@/components/ui/Boton";
import { Icono } from "@/components/ui/Icono";
import { obtenerCategoria } from "@/lib/categorias";
import { rutaDeAviso } from "@/lib/mapa/enlace";
import type { Reporte } from "@/lib/tipos";

/**
 * «Compartir» un aviso: abre el menú del teléfono (WhatsApp incluido) o copia el enlace. El mensaje dice el tipo y
 * el distrito, no lo que escribió el vecino. Quien lo usa decide si el aviso está en la red: uno guardado solo en
 * este teléfono no le abriría a nadie.
 */
export function CompartirAviso({ reporte }: { reporte: Reporte }) {
  const [estado, setEstado] = useState<"quieto" | "copiado" | "a_mano">("quieto");
  /** Cada toque escribe un mensaje nuevo: así el lector de pantalla lo repite. */
  const [toques, setToques] = useState(0);

  useEffect(() => {
    if (estado !== "copiado") return;
    const reloj = setTimeout(() => setEstado("quieto"), 2_000);
    return () => clearTimeout(reloj);
  }, [estado, toques]);

  const enlace = () => `${window.location.origin}${rutaDeAviso(reporte.id)}`;

  const compartir = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: "Vecino Seguro",
          text: `${obtenerCategoria(reporte.categoria).nombre} en ${reporte.zonaNombre}. Mira el aviso en Vecino Seguro:`,
          url: enlace(),
        });
        return;
      } catch (error) {
        // Cerró el menú sin elegir: no hay nada que copiar.
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(enlace());
      setEstado("copiado");
    } catch {
      setEstado("a_mano");
    }
    setToques((n) => n + 1);
  };

  return (
    <>
      <Boton variante="secundario" className="w-full" onClick={() => void compartir()}>
        <Icono nombre="enlace" className="h-4 w-4" />
        {estado === "copiado" ? "Enlace copiado" : "Compartir"}
      </Boton>
      <div role="status" className={estado === "a_mano" ? "text-base text-suave" : "sr-only"}>
        <div key={toques}>
          {estado === "copiado" ? "Enlace copiado." : null}
          {estado === "a_mano" ? (
            <>
              <p>No se pudo copiar solo. Mantén presionado el enlace para copiarlo:</p>
              <p className="select-all text-texto [overflow-wrap:anywhere]">{enlace()}</p>
            </>
          ) : null}
        </div>
      </div>
    </>
  );
}
