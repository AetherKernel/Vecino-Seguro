import type { Metadata } from "next";
import { FilaBotones } from "@/components/ui/Boton";
import { BotonEnlace } from "@/components/ui/BotonEnlace";
import { Icono } from "@/components/ui/Icono";
import { SimboloMarca } from "@/components/ui/SimboloMarca";
import { Tarjeta, TituloSeccion } from "@/components/ui/primitivos";
import { EnlacesLegales } from "@/components/legal/EnlacesLegales";
import { CONFIG } from "@/lib/config";

/** Con backend los avisos van al servidor y los vecinos los ven; sin él se quedan en el teléfono. */
const MODO_API = CONFIG.modoRegistro === "api";

/**
 * Landing: la dirección que se comparte con alguien que nunca oyó hablar del proyecto.
 *
 * Habla de lo que la app hace hoy y de lo que todavía no, sin tecnicismos. El detalle
 * (privacidad, límites, cómo está construida) vive en /acerca. Lo que no existe no se
 * promete: ni aviso a la policía, ni alertas con la app cerrada, ni red de vecinos activa.
 */

export const metadata: Metadata = {
  // `absolute`: la plantilla del layout repetiría el nombre («… · Vecino Seguro»).
  title: { absolute: "Qué es Vecino Seguro" },
  description:
    `Avisa lo que ves en tu cuadra en pocos toques, sin dar tu nombre. ${CONFIG.haySismos ? "Mira los sismos del IGP, encuentra" : "Encuentra"} hospitales cerca y cuida a tu familia.`,
  alternates: { canonical: "/landing" },
};

const PASOS = [
  {
    icono: "reportar" as const,
    t: "Avisa en pocos toques",
    d: "Eliges qué pasó, sumas una foto si quieres y se usa tu ubicación. Tu nombre no aparece.",
  },
  {
    icono: "reloj" as const,
    t: "Queda guardado",
    d: MODO_API
      ? "Tu aviso queda con fecha y hora, con tu alias y sin tu nombre."
      : "Tu aviso queda con fecha y hora en tu teléfono.",
  },
  {
    icono: "personas" as const,
    t: "Tu cuadra se entera",
    d: MODO_API
      ? "Tus vecinos verán tu aviso en el mapa."
      : "Cuando la red compartida esté activa, tus vecinos verán tu aviso.",
  },
  {
    icono: "telefono" as const,
    t: "En lo urgente, llama",
    d: "Los botones 105, 116 y 106 llaman a la policía, los bomberos y el SAMU. La app todavía no avisa a ninguna autoridad por ti.",
  },
] as const;

const PREGUNTAS = [
  {
    p: "¿Mi nombre aparece en los avisos?",
    r: "No. La red ve un alias, tipo vecino-1234-5678. Entrar con Google sirve para evitar avisos falsos; tu nombre y tu correo no se publican.",
  },
  {
    p: "¿Esto reemplaza al serenazgo o a la policía?",
    r: "No. Cuando algo es urgente, se llama al 105, 116 o 106. La app todavía no avisa a la policía ni al serenazgo por ti.",
  },
  {
    p: "¿Dónde se guarda mi aviso?",
    r: MODO_API
      ? "En nuestro servidor, con tu alias y sin tu nombre. Tus vecinos pueden verlo en el mapa. Puedes borrar todo desde «Borrar mi cuenta»."
      : "En tu teléfono. Cuando la red compartida esté activa, tus vecinos podrán verlo. Puedes borrar todo lo guardado cuando quieras.",
  },
  {
    p: "¿Me avisa si estoy con la app cerrada?",
    r: CONFIG.haySismos
      ? "Todavía no. Los avisos del Círculo y los sismos funcionan mientras la app está abierta."
      : "Todavía no. Los avisos del Círculo funcionan mientras la app está abierta.",
  },
] as const;

export default function PaginaLanding() {
  return (
    <div className="space-y-8 pb-4">
      <header className="px-4 pt-8">
        {/* Desde `md` la marca ya está en la barra lateral. */}
        <div className="flex items-center gap-4 lateral:hidden">
          <SimboloMarca className="h-8 w-8" />
          <p className="text-lg font-semibold tracking-tight text-texto">Vecino Seguro</p>
        </div>

        <h1 className="mt-4 text-3xl font-semibold leading-tight tracking-tight text-texto">
          Tu cuadra, más atenta. Sin dar tu nombre.
        </h1>
        <p className="mt-3 text-base leading-relaxed text-suave">
          {CONFIG.haySismos ? "Mira los sismos del IGP, encuentra" : "Encuentra"} hospitales cerca y
          cuida a tu familia. Avisa lo que ves en pocos toques.
        </p>

        <FilaBotones className="mt-5">
          <BotonEnlace href="/reportar">
            <Icono nombre="reportar" className="h-4 w-4" />
            Reportar un aviso
          </BotonEnlace>
          <BotonEnlace
            href="/mapa"
            variante="secundario"
          >
            <Icono nombre="mapa" className="h-4 w-4" />
            Ver el mapa
          </BotonEnlace>
        </FilaBotones>
      </header>

      <section className="px-4">
        <TituloSeccion>Cómo funciona</TituloSeccion>
        <ol className="space-y-2">
          {PASOS.map((paso, i) => (
            <Tarjeta como="li" key={paso.t} relleno="chico" className="flex gap-3">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-superficie-alta text-marca">
                <Icono nombre={paso.icono} className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-medium text-texto">
                  <span className="mr-1.5 text-tenue tabular-nums">{i + 1}.</span>
                  {paso.t}
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-suave">{paso.d}</p>
              </div>
            </Tarjeta>
          ))}
        </ol>
      </section>

      <section className="px-4">
        <TituloSeccion>Preguntas frecuentes</TituloSeccion>
        <div className="space-y-2">
          {PREGUNTAS.map((q) => (
            <Tarjeta como="details" key={q.p} relleno="ninguno" className="group">
              <summary className="toque flex cursor-pointer items-center justify-between gap-3 px-4 py-3 text-sm font-medium text-texto">
                {q.p}
                <Icono
                  nombre="flecha"
                  className="h-4 w-4 shrink-0 rotate-90 text-tenue transition group-open:-rotate-90"
                />
              </summary>
              <p className="px-4 pb-3.5 text-xs leading-relaxed text-suave">{q.r}</p>
            </Tarjeta>
          ))}
        </div>
      </section>

      <footer className="space-y-2 px-4 text-center">
        <p className="text-xs leading-relaxed text-tenue">
          Vecino Seguro no es una institución del Estado ni reemplaza a la policía o al
          serenazgo.
        </p>
        <EnlacesLegales />
      </footer>
    </div>
  );
}
