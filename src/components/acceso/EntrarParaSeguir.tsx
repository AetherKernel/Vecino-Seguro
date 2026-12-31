"use client";

import { signIn, useSession } from "next-auth/react";
import { createContext, use, useEffect, useRef, useState, type ReactNode } from "react";
import { useApp } from "@/components/proveedores/AppProvider";
import { useGoogleDisponible } from "@/components/proveedores/SesionProvider";
import { LogoGoogle } from "@/components/ui/LogoGoogle";
import { rutaDeAviso } from "@/lib/mapa/enlace";
import { anotarSalida } from "@/lib/mapa/salida-a-google";

/**
 * Confirmar y denunciar exigen cuenta cuando los avisos se comparten. `"mirando"`: todavía no se sabe si hay
 * sesión. Sin Google configurado no hay con qué entrar, y en modo simulado no hace falta: en los dos, "no".
 *
 * `rechazada`: el servidor acaba de decir que no hay sesión. Con la app abierta puede haber caducado sin que aquí se sepa.
 */
export function useFaltaCuenta(rechazada = false): "si" | "no" | "mirando" {
  const { status } = useSession();
  const googleDisponible = useGoogleDisponible();
  const { registro } = useApp();
  if (registro.simulado || !googleDisponible) return "no";
  if (rechazada) return "si";
  if (status === "authenticated") return "no";
  return status === "loading" ? "mirando" : "si";
}

/** Por qué hace falta entrar. `enfocar`: la persona acaba de tocar algo que desaparece, y el foco pasa a esto. */
export function MotivoParaEntrar({ enfocar, children }: { enfocar: boolean; children: ReactNode }) {
  const texto = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (!enfocar) return;
    texto.current?.focus({ preventScroll: true });
    texto.current?.parentElement?.scrollIntoView({ block: "nearest" });
  }, [enfocar]);
  return (
    <p ref={texto} tabIndex={-1} className="text-base leading-relaxed text-texto outline-none">
      {children}
    </p>
  );
}

/** Por qué falló el último intento, según `PuertaAcceso`. Arriba de la página lo tapa la hoja del aviso: se repite junto al botón. */
export const ErrorDeAcceso = createContext<string | null>(null);

/** Va a Google y vuelve al mismo aviso (ADR-168). El destino sale solo del id de un aviso ya cargado, nunca de la dirección. */
export function EntrarParaSeguir({ idReporte }: { idReporte: string }) {
  const [abriendo, setAbriendo] = useState(false);
  const error = use(ErrorDeAcceso);
  // Con «Atrás» desde Google el navegador puede devolver la página tal como quedó, con el botón apagado.
  useEffect(() => {
    const alVolver = () => setAbriendo(false);
    window.addEventListener("pageshow", alVolver);
    return () => window.removeEventListener("pageshow", alVolver);
  }, []);

  return (
    <>
      {error ? <p className="text-base leading-relaxed text-alerta">{error}</p> : null}
      <button
        type="button"
        disabled={abriendo}
        onClick={() => {
          setAbriendo(true);
          anotarSalida(() => window.sessionStorage, idReporte, Date.now());
          signIn("google", { redirectTo: rutaDeAviso(idReporte) }).catch(() => setAbriendo(false));
        }}
        className="toque flex w-full items-center justify-center gap-2.5 rounded-xl bg-white px-4 py-2 text-sm font-semibold text-[#1f1f1f] transition motion-safe:active:scale-[0.99] disabled:opacity-60"
      >
        <LogoGoogle />
        {abriendo ? "Abriendo Google…" : "Entrar con Google"}
      </button>
    </>
  );
}
