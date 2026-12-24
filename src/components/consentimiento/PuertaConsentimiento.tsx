"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { useState, type ReactNode } from "react";
import { useApp } from "@/components/proveedores/AppProvider";
import { Icono } from "@/components/ui/Icono";
import { Aviso } from "@/components/ui/primitivos";
import { rutaExigeConsentimiento } from "@/lib/acceso";
import {
  PROVEEDORES,
  TEXTO_ACEPTACION,
  TEXTO_CORREO,
  TEXTO_NOTIFICACIONES,
  TEXTO_PROVEEDORES,
} from "@/lib/textos-consentimiento";

/**
 * Casillas de consentimiento (ADR-108). Salen con sesion y sin la version vigente de los
 * Terminos aceptada. La app queda montada pero oculta, para no perder lo que la persona
 * tenia a medias; las paginas legales y la de borrar la cuenta quedan siempre a mano.
 */
export function PuertaConsentimiento({ children }: { children: ReactNode }) {
  const { faltaConsentimiento } = useApp();
  const pathname = usePathname();
  const bloquear = faltaConsentimiento && rutaExigeConsentimiento(pathname);

  return (
    <>
      <div hidden={bloquear}>{children}</div>
      {faltaConsentimiento ? <Formulario oculto={!bloquear} /> : null}
    </>
  );
}

function Formulario({ oculto }: { oculto: boolean }) {
  const { guardarConsentimiento } = useApp();
  const [acepta, setAcepta] = useState(false);
  const [notificaciones, setNotificaciones] = useState(false);
  const [correoNovedades, setCorreoNovedades] = useState(false);
  const [verProveedores, setVerProveedores] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const aceptar = async () => {
    setGuardando(true);
    setError(null);
    const resultado = await guardarConsentimiento({ notificaciones, correoNovedades });
    setGuardando(false);
    if (!resultado.ok) setError(resultado.mensaje);
  };

  return (
    <main
      hidden={oculto}
      aria-labelledby="titulo-consentimiento"
      className="mx-auto min-h-dvh w-full max-w-lg px-4 py-8"
    >
      <span className="grid h-12 w-12 place-items-center rounded-2xl bg-marca/15 text-marca">
        <Icono nombre="candado" className="h-6 w-6" />
      </span>
      <h1 id="titulo-consentimiento" className="mt-4 text-xl font-semibold tracking-tight text-texto">
        Antes de seguir
      </h1>
      <p className="mt-2 text-xs font-medium text-ambar">Borrador en revisión legal</p>

      <div className="tarjeta mt-4 divide-y divide-borde px-4">
        <Casilla id="acepta-terminos" marcada={acepta} onCambio={setAcepta}>
          {TEXTO_ACEPTACION.antes}
          <Link href="/terminos" className="font-medium text-marca underline">
            {TEXTO_ACEPTACION.terminos}
          </Link>
          {TEXTO_ACEPTACION.medio}
          <Link href="/privacidad" className="font-medium text-marca underline">
            {TEXTO_ACEPTACION.privacidad}
          </Link>
          {TEXTO_ACEPTACION.despues}
        </Casilla>
        <Casilla id="acepta-notificaciones" marcada={notificaciones} onCambio={setNotificaciones}>
          <span className="block text-[11px] uppercase tracking-wide text-tenue">Opcional</span>
          {TEXTO_NOTIFICACIONES}
        </Casilla>
        <Casilla id="acepta-correo" marcada={correoNovedades} onCambio={setCorreoNovedades}>
          <span className="block text-[11px] uppercase tracking-wide text-tenue">Opcional</span>
          {TEXTO_CORREO}
        </Casilla>
      </div>

      <div className="mt-4">
        <p className="text-xs leading-relaxed text-suave">{TEXTO_PROVEEDORES}</p>
        <button
          type="button"
          aria-expanded={verProveedores}
          aria-controls="lista-proveedores"
          onClick={() => setVerProveedores((v) => !v)}
          className="toque text-left text-xs font-medium text-marca underline"
        >
          {verProveedores ? "Ocultar" : "Ver cuáles"}
        </button>
        <ul id="lista-proveedores" hidden={!verProveedores} className="desplegado tarjeta space-y-2 p-3">
          {PROVEEDORES.map((p) => (
            <li key={p.nombre} className="text-xs leading-relaxed text-suave">
              <span className="font-medium text-texto">{p.nombre}</span> · {p.uso} · {p.pais}
            </li>
          ))}
        </ul>
      </div>

      {error ? (
        <div role="alert" className="mt-3">
          <Aviso tono="alerta" icono="alerta">
            {error}
          </Aviso>
        </div>
      ) : null}

      <button
        type="button"
        disabled={!acepta || guardando}
        onClick={() => void aceptar()}
        className="toque mt-4 w-full rounded-xl bg-marca py-3 text-sm font-semibold text-sobre-marca disabled:opacity-40"
      >
        {guardando ? "Guardando…" : "Aceptar y continuar"}
      </button>
      <button
        type="button"
        onClick={() => void signOut({ redirectTo: "/" })}
        className="toque mt-2 w-full rounded-xl border border-borde text-sm font-medium text-suave"
      >
        Cerrar sesión
      </button>
      <p className="mt-2 text-center">
        <Link
          href="/borrar-cuenta"
          className="toque inline-flex items-center justify-center text-xs text-tenue underline"
        >
          Borrar mi cuenta
        </Link>
      </p>
    </main>
  );
}

function Casilla({
  id,
  marcada,
  onCambio,
  children,
}: {
  id: string;
  marcada: boolean;
  onCambio: (marcada: boolean) => void;
  children: ReactNode;
}) {
  return (
    <div className="flex items-start gap-1 py-2">
      {/* El area tocable de la casilla mide 44 px aunque el cuadro se vea de 20. */}
      <label htmlFor={id} className="toque -ml-3 grid shrink-0 place-items-center">
        <input
          id={id}
          type="checkbox"
          checked={marcada}
          onChange={(e) => onCambio(e.target.checked)}
          className="h-5 w-5 accent-[var(--color-marca)]"
        />
      </label>
      <label htmlFor={id} className="min-h-11 py-3 text-sm leading-relaxed text-texto">
        {children}
      </label>
    </div>
  );
}
