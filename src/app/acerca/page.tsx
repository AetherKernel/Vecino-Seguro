import type { Metadata } from "next";
import Link from "next/link";
import { BotonEnlace } from "@/components/ui/BotonEnlace";
import { Encabezado } from "@/components/ui/Encabezado";
import { Tarjeta, TituloSeccion } from "@/components/ui/primitivos";
import { ARQUITECTURA } from "@/lib/arquitectura";
import { CONFIG } from "@/lib/config";
import { resumenDePrivacidad } from "@/lib/privacidad-resumen";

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
  "Reportar un aviso con foto y ubicación, con tu alias y sin tu nombre.",
  CONFIG.haySismos
    ? "Ver el mapa y los sismos que publica el Instituto Geofísico del Perú (IGP)."
    : "Ver en el mapa los avisos guardados en tu teléfono.",
  "Llamar a la policía, los bomberos o el SAMU (ambulancia) con un toque.",
  "Mostrar los hospitales y clínicas más cercanos, con su horario si lo tenemos.",
  "Compartir tu ubicación con tu familia por un rato, con la app abierta.",
] as const;

const NO_HACEMOS: readonly string[] = [
  "No avisamos a la policía ni al serenazgo por ti. Si es urgente, llama al 105, 116 o 106.",
  "No te avisamos con la app cerrada.",
  ...(CONFIG.modoRegistro === "api"
    ? []
    : ["Los avisos de otros vecinos aparecerán cuando la red compartida esté activa."]),
];

function Lista({ lineas }: { lineas: readonly string[] }) {
  return (
    <Tarjeta como="ul" className="space-y-2">
      {lineas.map((linea) => (
        <li key={linea} className="flex gap-2 text-sm leading-relaxed text-suave">
          <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-tenue" />
          {linea}
        </li>
      ))}
    </Tarjeta>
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
          Una app gratuita para que los vecinos de Lima y Callao avisen de lo que ven,{" "}
          {CONFIG.haySismos ? "se informen de sismos y de" : "encuentren"} hospitales cercanos y
          cuiden a su familia. Se usa desde el celular y no
          hace falta descargarla de una tienda.
        </p>
        <p className="text-sm leading-relaxed text-suave">
          Existe porque en muchos barrios no sabemos a quién avisar de algo sospechoso, ni si
          servirá, ni cómo hacerlo sin exponernos. Vecino Seguro quiere ser un lugar más ordenado
          que un chat de WhatsApp, con un nombre de usuario inventado en vez de tu nombre.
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
        <Lista lineas={resumenDePrivacidad(CONFIG.modoRegistro === "api")} />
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
          No somos una institución del Estado y no reemplazamos a la policía ni al serenazgo. Cuando
          algo es urgente, se llama.
        </p>
      </section>

      <section className="space-y-2 px-4">
        <BotonEnlace
          href="/borrar-cuenta"
          variante="secundario"
        >
          Borrar mis datos
        </BotonEnlace>
        <Tarjeta relleno="ninguno" className="px-4 py-3">
          <p className="text-xs text-tenue">
            {meta.nombre} · versión de prueba {meta.version.split("-")[0]}
          </p>
        </Tarjeta>
      </section>
    </div>
  );
}
