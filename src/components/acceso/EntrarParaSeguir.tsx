"use client";

import { signIn, useSession } from "next-auth/react";
import { useEffect, useState } from "react";
import { useApp } from "@/components/proveedores/AppProvider";
import { useGoogleDisponible } from "@/components/proveedores/SesionProvider";
import { LogoGoogle } from "@/components/ui/LogoGoogle";
import { rutaDeAviso } from "@/lib/mapa/enlace";

/**
 * Confirmar y denunciar exigen cuenta cuando los avisos se comparten. `"mirando"`: todavía no se sabe si hay
 * sesión. Sin Google configurado no hay con qué entrar, y en modo simulado no hace falta: en los dos, "no".
 */
export function useFaltaCuenta(): "si" | "no" | "mirando" {
  const { status } = useSession();
  const googleDisponible = useGoogleDisponible();
  const { registro } = useApp();
  if (registro.simulado || !googleDisponible || status === "authenticated") return "no";
  return status === "loading" ? "mirando" : "si";
}

/** Va a Google y vuelve al mismo aviso (ADR-168). El destino sale solo del id de un aviso ya cargado, nunca de la dirección. */
export function EntrarParaSeguir({ idReporte }: { idReporte: string }) {
  const [abriendo, setAbriendo] = useState(false);
  // Con «Atrás» desde Google el navegador puede devolver la página tal como quedó, con el botón apagado.
  useEffect(() => {
    const alVolver = () => setAbriendo(false);
    window.addEventListener("pageshow", alVolver);
    return () => window.removeEventListener("pageshow", alVolver);
  }, []);

  return (
    <button
      type="button"
      disabled={abriendo}
      onClick={() => {
        setAbriendo(true);
        signIn("google", { redirectTo: rutaDeAviso(idReporte) }).catch(() => setAbriendo(false));
      }}
      className="toque flex w-full items-center justify-center gap-2.5 rounded-xl bg-white px-4 py-2 text-sm font-semibold text-[#1f1f1f] transition motion-safe:active:scale-[0.99] disabled:opacity-60"
    >
      <LogoGoogle />
      {abriendo ? "Abriendo Google…" : "Entrar con Google"}
    </button>
  );
}
