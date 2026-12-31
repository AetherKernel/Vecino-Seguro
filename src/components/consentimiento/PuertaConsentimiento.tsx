"use client";

import Link from "next/link";
import { useLayoutEffect, useState, type ReactNode } from "react";
import { LlamadaUrgente } from "@/components/emergencia/LlamadaUrgente";
import { useCerrarSesion } from "@/components/cuenta/useCerrarSesion";
import { useApp } from "@/components/proveedores/AppProvider";
import { Boton } from "@/components/ui/Boton";
import { BotonEnlace } from "@/components/ui/BotonEnlace";
import { Aviso, Tarjeta } from "@/components/ui/primitivos";
import { AVISO_COMPLEMENTA } from "@/lib/emergencias";
import {
  PROVEEDORES,
  TEXTO_ACEPTACION,
  TEXTO_CORREO,
  TEXTO_NOTIFICACIONES,
  TEXTO_PROVEEDORES,
} from "@/lib/textos-consentimiento";
import { useEnTerminos } from "./useEnTerminos";

/**
 * Casillas de consentimiento (ADR-108). Salen con sesion y sin la version vigente de los
 * Terminos aceptada. La app queda montada pero oculta, para no perder lo que la persona
 * tenia a medias; las paginas legales y la de borrar la cuenta quedan siempre a mano.
 */
export function PuertaConsentimiento({ children }: { children: ReactNode }) {
  const { faltaConsentimiento } = useApp();
  const bloquear = useEnTerminos();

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
  const { cerrando, problema, cerrar } = useCerrarSesion();

  // Sale cuando responde el servidor: si ya se había bajado en la app, abriría a la mitad y sin
  // los números a la vista. Al aceptar pasa lo mismo con la pantalla que vuelve (V2-151): se sube en la
  // limpieza, que corre antes de que el Mapa abra el aviso del enlace y lleve la página hasta él.
  useLayoutEffect(() => {
    if (oculto) return;
    const arriba = () => window.scrollTo({ top: 0, behavior: "instant" });
    arriba();
    return arriba;
  }, [oculto]);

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
      className="mx-auto min-h-dvh w-full max-w-lg px-4 pb-8 pt-4"
    >
      <h1 id="titulo-consentimiento" className="text-xl font-semibold tracking-tight text-texto">
        Antes de seguir
      </h1>
      {/* Esta pantalla tapa toda la app en el primer uso: llamar no puede depender de aceptar.
          Sin adornos encima, para que los tres se vean sin desplazarse con letra al 200 %. */}
      <LlamadaUrgente className="mt-2" />
      <p className="mt-2 text-xs font-medium text-ambar">Borrador en revisión legal</p>

      <Tarjeta como="div" relleno="ninguno" className="mt-4 divide-y divide-borde px-4">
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
          <span className="block text-xs uppercase tracking-wide text-tenue">Opcional</span>
          {TEXTO_NOTIFICACIONES}
        </Casilla>
        <Casilla id="acepta-correo" marcada={correoNovedades} onCambio={setCorreoNovedades}>
          <span className="block text-xs uppercase tracking-wide text-tenue">Opcional</span>
          {TEXTO_CORREO}
        </Casilla>
      </Tarjeta>
      {/* Aclaración aparte: las frases que se aceptan son las de la Parte D y no cambian. */}
      <p className="mt-2 text-xs leading-relaxed text-suave">
        Todavía no enviamos estas notificaciones ni correos. Guardamos tu elección para cuando
        empecemos.
      </p>

      <div className="mt-4">
        <p className="text-xs leading-relaxed text-suave">{TEXTO_PROVEEDORES}</p>
        <Boton
          aria-expanded={verProveedores}
          aria-controls="lista-proveedores"
          onClick={() => setVerProveedores((v) => !v)}
          variante="texto"
        >
          {verProveedores ? "Ocultar" : "Ver cuáles"}
        </Boton>
        <Tarjeta como="ul" id="lista-proveedores" hidden={!verProveedores} relleno="ninguno" className="desplegado space-y-2 p-3">
          {PROVEEDORES.map((p) => (
            <li key={p.nombre} className="text-xs leading-relaxed text-suave">
              <span className="font-medium text-texto">{p.nombre}</span> · {p.uso} · {p.pais}
            </li>
          ))}
        </Tarjeta>
      </div>

      {error ? (
        <div role="alert" className="mt-3">
          <Aviso tono="alerta" icono="alerta">
            {error}
          </Aviso>
        </div>
      ) : null}

      <Boton
        disabled={!acepta}
        cargando={guardando}
        onClick={() => void aceptar()}
        className="mt-4 w-full"
      >
        {guardando ? "Guardando…" : "Aceptar y continuar"}
      </Boton>
      <Boton cargando={cerrando} onClick={cerrar} variante="secundario" className="mt-2 w-full">
        {cerrando ? "Cerrando…" : "Cerrar sesión"}
      </Boton>
      {problema ? (
        <div role="alert" className="mt-2">
          <Aviso tono="alerta" icono="alerta">
            {problema}
          </Aviso>
        </div>
      ) : null}
      <p className="mt-2 text-center">
        <BotonEnlace
          href="/borrar-cuenta"
          variante="texto"
        >
          Borrar mi cuenta
        </BotonEnlace>
      </p>
      <p className="mt-2 text-center text-sm leading-relaxed text-suave">{AVISO_COMPLEMENTA}</p>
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
