"use client";

import { useSession } from "next-auth/react";
import { useEffect, useState } from "react";
import { FalloDeGoogle } from "@/components/acceso/FalloDeGoogle";
import { useEntrarConGoogle } from "@/components/acceso/useEntrarConGoogle";
import { BorrarCuenta } from "@/components/cuenta/BorrarCuenta";
import { BorrarSoloTelefono } from "@/components/cuenta/BorrarSoloTelefono";
import { useApp } from "@/components/proveedores/AppProvider";
import { useGoogleDisponible } from "@/components/proveedores/SesionProvider";
import { LogoGoogle } from "@/components/ui/LogoGoogle";
import { Aviso } from "@/components/ui/primitivos";
import { hayDatosLocales, sinNadaQueBorrar } from "@/lib/datos-locales";

/** Parte interactiva de /borrar-cuenta: entrar con Google y confirmar, o borrar solo el teléfono. */
export function AccesoBorrarCuenta() {
  const { status } = useSession();
  const disponible = useGoogleDisponible();
  const { identidad, reportes } = useApp();
  const { abriendo, entrar, fallo, aviso, boton } = useEntrarConGoogle();
  // `null` hasta mirar (o si el navegador no deja): ahí el botón queda disponible, sin afirmar nada.
  const [hayDatos, setHayDatos] = useState<boolean | null>(null);

  // Se mira qué hay en el teléfono sin crear nada, y se vuelve a mirar cada vez que cambia el estado
  // de la app (la identidad y los datos de demostración se escriben después de montar) y una vez más
  // al terminar de pintar: una sola lectura al montar podía llegar antes que ellos (V2-030).
  useEffect(() => {
    setHayDatos(hayDatosLocales());
    const luego = window.setTimeout(() => setHayDatos(hayDatosLocales()), 0);
    return () => window.clearTimeout(luego);
  }, [identidad, reportes]);

  if (status === "loading") {
    return <p className="text-sm text-tenue">Cargando…</p>;
  }

  if (disponible && status !== "authenticated") {
    return (
      <div className="space-y-3">
        <p className="text-sm leading-relaxed text-suave">
          Entra con la misma cuenta de Google para saber qué borrar.
        </p>
        <FalloDeGoogle fallo={fallo} ref={aviso} />
        <button
          ref={boton}
          type="button"
          disabled={abriendo}
          onClick={() => entrar("/borrar-cuenta")}
          className="toque flex w-full items-center justify-center gap-2.5 rounded-xl bg-white text-sm font-semibold text-[#1f1f1f] disabled:opacity-60"
        >
          <LogoGoogle />
          {abriendo ? "Abriendo Google…" : "Continuar con Google"}
        </button>
        {hayDatos !== false ? <BorrarSoloTelefono /> : null}
      </div>
    );
  }

  if (
    sinNadaQueBorrar({
      hayDatos,
      conSesion: status === "authenticated",
      hayIdentidad: identidad !== null,
    })
  ) {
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
