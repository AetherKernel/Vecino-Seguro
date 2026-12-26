"use client";

import { useEffect, useRef } from "react";
import { LlamadaUrgente } from "@/components/emergencia/LlamadaUrgente";
import { Boton, FilaBotones } from "@/components/ui/Boton";
import { BotonEnlace } from "@/components/ui/BotonEnlace";
import { Icono } from "@/components/ui/Icono";
import { useRecargaSegura } from "@/components/ui/useRecargaSegura";
import { esFalloDeDescarga } from "@/lib/fallo-descarga";

/** Cuándo se pidió el último reintento: si la pantalla vuelve a fallar, esta se monta de nuevo sin memoria. */
let ultimoIntento = 0;

/**
 * Frontera de error de la app.
 *
 * Importa para la demo: si una pantalla revienta en vivo, el vecino (y el jurado)
 * ven algo entendible y un boton para seguir, no la pantalla blanca de Next.
 */
export default function ErrorApp({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const sinDescargar = esFalloDeDescarga(error);
  const { estado, recargar } = useRecargaSegura();

  const probando = estado === "probando";
  const boton = useRef<HTMLButtonElement>(null);

  // Quien usa teclado o lector de pantalla no pierde el lugar (V2-077): si el reintento sale bien,
  // el foco queda en el contenido; si vuelve a fallar, regresa al botón.
  const reintentar = () => {
    if (probando) return;
    if (sinDescargar) return recargar();
    ultimoIntento = Date.now();
    document.getElementById("contenido")?.focus({ preventScroll: true });
    reset();
  };

  useEffect(() => {
    if (Date.now() - ultimoIntento < 2_000) boton.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    // En Vercel esto queda en los logs de runtime del deploy.
    console.error("[vecino-seguro] error en la interfaz:", error);
  }, [error]);

  return (
    <div className="flex min-h-[70dvh] flex-col items-center justify-center px-4 py-8 text-center">
      <span className="grid h-14 w-14 place-items-center rounded-2xl bg-alerta/12 text-alerta">
        <Icono nombre="alerta" className="h-7 w-7" />
      </span>
      <h1 className="mt-4 text-lg font-semibold text-texto">
        {sinDescargar ? "No pudimos abrir esta pantalla" : "Algo se rompió en esta pantalla"}
      </h1>

      <LlamadaUrgente className="mt-4 w-full max-w-xs text-left" />
      <p className="mt-1.5 max-w-xs text-sm leading-relaxed text-suave">
        {sinDescargar
          ? "Puede que la app se haya actualizado o que fallara la conexión. Toca «Reintentar» para recargarla. Tus reportes siguen guardados."
          : "Tus reportes siguen guardados. Puedes reintentar sin perder nada."}
      </p>
      <p role="status" className="mt-1.5 max-w-xs text-sm font-medium text-ambar">
        {estado === "sin_red" ? "Todavía no hay conexión." : null}
      </p>
      {error.digest ? (
        <p className="mt-3 font-mono text-xs text-tenue">ref: {error.digest}</p>
      ) : null}

      <FilaBotones className="mt-6 w-full max-w-xs">
        {/* No se apaga mientras prueba: un botón `disabled` suelta el foco. */}
        <Boton ref={boton} variante="secundario" inmediato onClick={reintentar} aria-disabled={probando}>
          {probando ? "Probando…" : "Reintentar"}
        </Boton>
        <BotonEnlace
          href="/"
          variante="secundario"
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey) return;
            // Sin red, el enlace puede acabar en la página de error del navegador, sin los teléfonos.
            e.preventDefault();
            recargar("/");
          }}
        >
          Ir al inicio
        </BotonEnlace>
      </FilaBotones>
    </div>
  );
}
