"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { focoLibre, fueUnToque } from "@/lib/foco-aviso";
import { Boton, type VarianteBoton } from "./Boton";
import { useRecargaSegura } from "./useRecargaSegura";

/** El último reintento y dónde quedó el foco: si la parte vuelve a fallar, el botón es uno nuevo, sin memoria. */
let ultimo: { en: number; refugio: HTMLElement | null } | null = null;

/**
 * «Reintentar» para una parte que no cargó. Si ya falló más de una vez suele ser una versión nueva
 * de la app, y entonces ofrece recargar la página, pero solo cuando hay red.
 *
 * Quien usa teclado o lector de pantalla no pierde el lugar (V2-077): mientras se vuelve a pedir, el
 * foco espera en el panel o en `#contenido`, y si falla otra vez regresa al botón.
 */
export function BotonReintento({
  fallos,
  reintentar,
  variante,
  className,
  textoReintentar = "Reintentar",
  textoRecargar = "Recargar",
}: {
  fallos: number;
  reintentar: () => void;
  variante?: Exclude<VarianteBoton, "icono">;
  className?: string;
  textoReintentar?: ReactNode;
  textoRecargar?: ReactNode;
}) {
  const { estado, recargar } = useRecargaSegura();
  const toca = fallos > 1;
  const probando = estado === "probando";
  const boton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const previo = ultimo;
    ultimo = null;
    if (!previo || !fueUnToque(previo.en, Date.now())) return;
    // Si la persona ya siguió con otra cosa, no se le quita el foco.
    if (focoLibre(document) || document.activeElement === previo.refugio) boton.current?.focus({ preventScroll: true });
  }, []);

  const tocar = () => {
    if (probando) return;
    if (toca) return recargar();
    const refugio = boton.current?.closest<HTMLElement>('[tabindex="-1"]') ?? null;
    ultimo = { en: Date.now(), refugio };
    refugio?.focus({ preventScroll: true });
    reintentar();
  };

  return (
    <>
      {/* No se apaga mientras prueba: un botón `disabled` suelta el foco. */}
      <Boton ref={boton} variante={variante} onClick={tocar} aria-disabled={probando} className={className}>
        {probando ? "Probando…" : toca ? textoRecargar : textoReintentar}
      </Boton>
      {toca ? (
        <p role="status" className="w-full text-center text-xs font-medium text-ambar">
          {estado === "sin_red" ? "Todavía no hay conexión." : null}
        </p>
      ) : null}
    </>
  );
}
