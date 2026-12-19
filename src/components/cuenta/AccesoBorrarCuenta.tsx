"use client";

import { signIn, useSession } from "next-auth/react";
import { useState } from "react";
import { BorrarCuenta } from "@/components/cuenta/BorrarCuenta";
import { useApp } from "@/components/proveedores/AppProvider";
import { useGoogleDisponible } from "@/components/proveedores/SesionProvider";
import { LogoGoogle } from "@/components/ui/LogoGoogle";
import { Aviso } from "@/components/ui/primitivos";

/** Parte interactiva de /borrar-cuenta: entrar con Google y confirmar. */
export function AccesoBorrarCuenta() {
  const { status } = useSession();
  const disponible = useGoogleDisponible();
  const { identidad, registro } = useApp();
  const [abriendo, setAbriendo] = useState(false);

  if (status === "loading") {
    return <p className="text-sm text-tenue">Cargando…</p>;
  }

  if (disponible && status !== "authenticated") {
    return (
      <div className="space-y-3">
        <p className="text-sm leading-relaxed text-suave">
          Entra con la misma cuenta de Google para saber que borrar.
        </p>
        <button
          type="button"
          disabled={abriendo}
          onClick={() => {
            setAbriendo(true);
            void signIn("google", { redirectTo: "/borrar-cuenta" });
          }}
          className="toque flex w-full items-center justify-center gap-2.5 rounded-xl bg-white text-sm font-semibold text-[#1f1f1f] disabled:opacity-60"
        >
          <LogoGoogle />
          {abriendo ? "Abriendo Google…" : "Continuar con Google"}
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {registro.simulado ? (
        <Aviso tono="info" icono="candado">
          En esta version tus avisos viven solo en este telefono: aqui se borra lo de este
          dispositivo.
        </Aviso>
      ) : null}
      {identidad ? (
        <p className="text-sm text-suave">
          Vas a borrar lo de <span className="font-mono text-texto">{identidad.seudonimo}</span>.
        </p>
      ) : null}
      <BorrarCuenta />
    </div>
  );
}
