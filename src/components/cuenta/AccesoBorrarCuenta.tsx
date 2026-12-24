"use client";

import { signIn, useSession } from "next-auth/react";
import { useEffect, useState } from "react";
import { BorrarCuenta } from "@/components/cuenta/BorrarCuenta";
import { useApp } from "@/components/proveedores/AppProvider";
import { useGoogleDisponible } from "@/components/proveedores/SesionProvider";
import { LogoGoogle } from "@/components/ui/LogoGoogle";
import { Aviso } from "@/components/ui/primitivos";
import { hayDatosLocales } from "@/lib/datos-locales";

/** Parte interactiva de /borrar-cuenta: entrar con Google y confirmar. */
export function AccesoBorrarCuenta() {
  const { status } = useSession();
  const disponible = useGoogleDisponible();
  const { identidad } = useApp();
  const [abriendo, setAbriendo] = useState(false);
  // `null` hasta mirar (o si el navegador no deja): ahí el botón queda disponible, sin afirmar nada.
  const [hayDatos, setHayDatos] = useState<boolean | null>(null);

  // Al cargar la pantalla de una vez (recarga, enlace compartido) se mira qué hay en el teléfono sin
  // crear nada: si no hay nada, se dice, en vez de dejar un botón apagado sin explicación (V2-030).
  useEffect(() => {
    setHayDatos(hayDatosLocales());
  }, []);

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

  if (status !== "authenticated" && hayDatos === false) {
    return (
      <div role="status">
        <Aviso tono="info" icono="check">
          No hay nada guardado por la app en este teléfono: no tienes avisos, Círculo ni alias que
          borrar. Si vuelves a usar la app, se crearán de nuevo.
        </Aviso>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {identidad ? (
        <p className="text-sm text-suave">
          Vas a borrar lo de <span className="font-mono text-texto">{identidad.seudonimo}</span>.
        </p>
      ) : null}
      <BorrarCuenta />
    </div>
  );
}
