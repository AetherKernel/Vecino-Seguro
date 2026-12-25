"use client";

import { useEffect, useState } from "react";
import { Icono } from "@/components/ui/Icono";
import {
  CLAVE_INSTALACION,
  debeInvitar,
  descartar,
  leerEstado,
  plataformaDe,
  type EstadoInstalacion,
  type Plataforma,
} from "@/lib/instalacion";

/**
 * Invitación a instalar la app, desde la segunda visita (nunca en la primera) y con
 * "Ahora no" (no vuelve en 30 días). En Android y escritorio solo aparece si el navegador
 * ofrece instalar (`beforeinstallprompt`): sin eso no habría nada que instalar. En iPhone
 * no hay botón de instalar: se explica el gesto.
 */

interface EventoInstalacion extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const CLAVE_VISITA = "vecino-seguro:visita-contada";

function yaInstalada(): boolean {
  if (typeof window === "undefined") return false;
  const navegador = window.navigator as Navigator & { standalone?: boolean };
  return window.matchMedia("(display-mode: standalone)").matches || navegador.standalone === true;
}

export function InvitarInstalar() {
  const [estado, setEstado] = useState<EstadoInstalacion | null>(null);
  const [plataforma, setPlataforma] = useState<Plataforma>("escritorio");
  const [evento, setEvento] = useState<EventoInstalacion | null>(null);
  const [instalada, setInstalada] = useState(false);

  useEffect(() => {
    let guardado = leerEstado(null);
    try {
      guardado = leerEstado(window.localStorage.getItem(CLAVE_INSTALACION));
      // Una visita es una sesión del navegador, no cada carga de la portada.
      if (!window.sessionStorage.getItem(CLAVE_VISITA)) {
        window.sessionStorage.setItem(CLAVE_VISITA, "1");
        guardado = { ...guardado, visitas: guardado.visitas + 1 };
        window.localStorage.setItem(CLAVE_INSTALACION, JSON.stringify(guardado));
      }
    } catch {
      // Sin almacenamiento no se puede contar visitas: no se molesta a nadie.
    }
    setEstado(guardado);
    setPlataforma(plataformaDe(navigator.userAgent, navigator.maxTouchPoints > 1));
    setInstalada(yaInstalada());

    const alOfrecer = (e: Event) => {
      e.preventDefault();
      setEvento(e as EventoInstalacion);
    };
    const alInstalar = () => setInstalada(true);
    window.addEventListener("beforeinstallprompt", alOfrecer);
    window.addEventListener("appinstalled", alInstalar);
    return () => {
      window.removeEventListener("beforeinstallprompt", alOfrecer);
      window.removeEventListener("appinstalled", alInstalar);
    };
  }, []);

  if (!estado || !debeInvitar(estado, Date.now(), instalada)) return null;
  // Android y escritorio: sin el aviso del navegador no hay nada que ofrecer.
  if (plataforma !== "ios" && !evento) return null;

  const cerrar = () => {
    const siguiente = descartar(estado, Date.now());
    try {
      window.localStorage.setItem(CLAVE_INSTALACION, JSON.stringify(siguiente));
    } catch {
      // Sin almacenamiento volverá a salir en la próxima visita.
    }
    setEstado(siguiente);
  };

  const instalar = async () => {
    if (!evento) return;
    await evento.prompt();
    const { outcome } = await evento.userChoice;
    setEvento(null);
    if (outcome === "dismissed") cerrar();
  };

  const titulo =
    plataforma === "escritorio" ? "Instálala en esta computadora" : "Ten Vecino Seguro a un toque";
  const texto =
    plataforma === "ios"
      ? "Toca Compartir y luego «Agregar a inicio»."
      : plataforma === "android"
        ? "Instálala en tu celular y ábrela como cualquier app, sin pasar por una tienda."
        : "Se abre en su propia ventana, sin barra del navegador.";

  return (
    <div className="tarjeta flex items-start gap-3 p-4" role="region" aria-label="Instalar la app">
      <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-superficie-alta text-marca">
        <Icono nombre="inicio" className="h-4 w-4" />
      </span>
      <div className="min-w-0 flex-1">
        <h3 className="text-sm font-semibold text-texto">{titulo}</h3>
        <p className="mt-0.5 text-xs leading-relaxed text-suave">{texto}</p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={cerrar}
            className="toque rounded-xl border border-borde-control text-sm font-medium text-suave"
          >
            Ahora no
          </button>
          <button
            type="button"
            onClick={plataforma === "ios" ? cerrar : () => void instalar()}
            className="toque rounded-xl bg-marca text-sm font-semibold text-fondo"
          >
            {plataforma === "ios" ? "Entendido" : "Instalar"}
          </button>
        </div>
      </div>
    </div>
  );
}
