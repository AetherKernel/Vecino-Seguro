import type { Metadata } from "next";
import Link from "next/link";
import { Encabezado } from "@/components/ui/Encabezado";
import { Icono } from "@/components/ui/Icono";
import { Tarjeta, TituloSeccion } from "@/components/ui/primitivos";
import { ARQUITECTURA } from "@/lib/arquitectura";

export const metadata: Metadata = {
  title: "Acerca de",
  description:
    "Qué es Vecino Seguro, qué hace hoy, qué todavía no hace y cómo cuida tu privacidad.",
  alternates: { canonical: "/acerca" },
};

/**
 * Acerca de: lo que la app hace hoy y lo que todavía no, dicho sin adornos. Todo lo de
 * "Qué hacemos hoy" y "Cómo cuidamos tu privacidad" se verificó en el código de esta
 * versión; lo que no existe va en "Qué todavía no hacemos".
 */

const HACEMOS = [
  "Reportar un aviso con foto y ubicación, guardado en tu teléfono.",
  "Ver el mapa y los sismos que publica el IGP.",
  "Llamar a la policía, los bomberos o el SAMU con un toque.",
  "Mostrar los hospitales y clínicas más cercanos, con su horario si lo tenemos.",
  "Compartir tu ubicación con tu familia por un rato, con la app abierta.",
] as const;

const NO_HACEMOS = [
  "No avisamos a la policía ni al serenazgo por ti. Si es urgente, llama al 105, 116 o 106.",
  "No te avisamos con la app cerrada.",
  "Los avisos de otros vecinos aparecerán cuando la red compartida esté activa.",
] as const;

const PRIVACIDAD = [
  "La red ve un alias, no tu nombre ni tu correo.",
  "Tu ubicación al reportar se recorta a unos 11 metros; la de los hospitales cercanos se calcula en tu teléfono y no se envía.",
  "Las fotos se guardan sin los datos ocultos de la cámara (modelo del teléfono, GPS).",
  "Puedes borrar todo lo guardado en tu teléfono cuando quieras.",
] as const;

function Lista({ lineas }: { lineas: readonly string[] }) {
  return (
    <ul className="tarjeta space-y-2 p-4">
      {lineas.map((linea) => (
        <li key={linea} className="flex gap-2 text-sm leading-relaxed text-suave">
          <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-tenue" />
          {linea}
        </li>
      ))}
    </ul>
  );
}

export default function PaginaAcerca() {
  const { meta } = ARQUITECTURA;

  return (
    <div className="space-y-6 pb-4">
      <Encabezado
        titulo="Acerca de Vecino Seguro"
        bajada="Lo que pasa en tu cuadra, sin dar tu nombre."
      />

      <section className="space-y-2 px-4">
        <TituloSeccion>Qué es</TituloSeccion>
        <p className="text-sm leading-relaxed text-suave">
          Una app gratuita para que los vecinos de Lima y Callao avisen de lo que ven, se
          informen de sismos y de hospitales cercanos, y cuiden a su familia. Se usa desde el
          celular y no hace falta descargarla de una tienda.
        </p>
        <p className="text-sm leading-relaxed text-suave">
          Existe porque en muchos barrios no sabemos a quién avisar de algo sospechoso, ni si
          servirá, ni cómo hacerlo sin exponernos. Vecino Seguro quiere ser un lugar más
          ordenado que un chat de WhatsApp, con un alias en vez de tu nombre.
        </p>
      </section>

      <section className="space-y-2 px-4">
        <TituloSeccion>Qué hacemos hoy</TituloSeccion>
        <Lista lineas={HACEMOS} />
      </section>

      <section className="space-y-2 px-4">
        <TituloSeccion>Qué todavía no hacemos</TituloSeccion>
        <Lista lineas={NO_HACEMOS} />
      </section>

      <section className="space-y-2 px-4">
        <TituloSeccion>Cómo cuidamos tu privacidad</TituloSeccion>
        <Lista lineas={PRIVACIDAD} />
        <p className="text-xs leading-relaxed text-tenue">
          <Link href="/privacidad" className="underline">
            Privacidad
          </Link>{" "}
          y{" "}
          <Link href="/terminos" className="underline">
            Términos
          </Link>{" "}
          son borradores en revisión legal.
        </p>
      </section>

      <section className="space-y-2 px-4">
        <TituloSeccion>Qué no somos</TituloSeccion>
        <p className="text-sm leading-relaxed text-suave">
          No somos una institución del Estado y no reemplazamos a la policía ni al serenazgo.
          Cuando algo es urgente, se llama.
        </p>
      </section>

      <section className="space-y-2 px-4">
        <Link
          href="/borrar-cuenta"
          className="toque flex items-center justify-center rounded-xl border border-borde text-sm font-medium text-suave"
        >
          Borrar mis datos de este teléfono
        </Link>
        <Link
          href="/arquitectura"
          className="tarjeta flex items-center gap-3 px-4 py-3.5 transition active:scale-[0.99]"
        >
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-superficie-alta text-info">
            <Icono nombre="arquitectura" className="h-4 w-4" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-medium text-texto">Cómo está construida</span>
            <span className="block text-xs text-tenue">
              Para quien quiere ver las capas, las decisiones y los límites
            </span>
          </span>
          <Icono nombre="flecha" className="h-4 w-4 shrink-0 text-tenue" />
        </Link>
        <Tarjeta className="px-4 py-3">
          <p className="text-xs text-tenue">
            {meta.nombre} · versión {meta.version}
          </p>
        </Tarjeta>
      </section>
    </div>
  );
}
