"use client";

import { useSession } from "next-auth/react";
import { use, useEffect, useRef, type ReactNode } from "react";
import { ErrorDeAcceso } from "@/components/acceso/error-de-acceso";
import { FalloDeGoogle } from "@/components/acceso/FalloDeGoogle";
import { useEntrarConGoogle } from "@/components/acceso/useEntrarConGoogle";
import { useApp } from "@/components/proveedores/AppProvider";
import { useGoogleDisponible } from "@/components/proveedores/SesionProvider";
import { LogoGoogle } from "@/components/ui/LogoGoogle";
import { rutaDeAviso } from "@/lib/mapa/enlace";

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

/**
 * Por qué hace falta entrar. `enfocar`: la persona acaba de tocar algo que desaparece, y el foco pasa a esto.
 * `seFue`: mientras esperaba ya deslizó, y no se la mueve.
 */
export function MotivoParaEntrar({ enfocar, seFue, children }: { enfocar: boolean; seFue?: boolean; children: ReactNode }) {
  const texto = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (!enfocar) return;
    texto.current?.focus({ preventScroll: true });
    if (!seFue) texto.current?.parentElement?.scrollIntoView({ block: "nearest" });
  }, [enfocar, seFue]);
  return (
    <p ref={texto} tabIndex={-1} className="text-base leading-relaxed text-texto outline-none">
      {children}
    </p>
  );
}

/** El botón que lleva a Google. Qué hacer al tocarlo, y a dónde se vuelve, lo dice quien lo usa. */
export function BotonDeGoogle({
  abriendo,
  fallo,
  aviso,
  boton,
  alTocar,
}: Omit<ReturnType<typeof useEntrarConGoogle>, "entrar"> & { alTocar: () => void }) {
  return (
    <>
      <FalloDeGoogle fallo={fallo} ref={aviso} />
      <button
        ref={boton}
        type="button"
        disabled={abriendo}
        onClick={alTocar}
        className="toque flex w-full items-center justify-center gap-2.5 rounded-xl bg-white px-4 py-2 text-sm font-semibold text-[#1f1f1f] transition motion-safe:active:scale-[0.99] disabled:opacity-60"
      >
        <LogoGoogle />
        {abriendo ? "Abriendo Google…" : "Entrar con Google"}
      </button>
    </>
  );
}

/** Va a Google y vuelve al mismo aviso (ADR-168). El destino sale solo del id de un aviso ya cargado, nunca de la dirección. */
export function EntrarParaSeguir({ idReporte }: { idReporte: string }) {
  const { entrar, ...salida } = useEntrarConGoogle();
  const error = use(ErrorDeAcceso);

  return (
    <>
      {error ? <p className="text-base leading-relaxed text-alerta">{error.texto}</p> : null}
      <BotonDeGoogle {...salida} alTocar={() => entrar(rutaDeAviso(idReporte), idReporte)} />
    </>
  );
}
