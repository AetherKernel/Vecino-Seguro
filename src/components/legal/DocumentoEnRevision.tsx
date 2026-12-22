import Link from "next/link";
import { Encabezado } from "@/components/ui/Encabezado";

/**
 * Términos y Privacidad mientras la revisión legal no los apruebe: la dirección ya existe y
 * dice su estado, pero el texto del borrador no se publica. Lo que sí se puede afirmar hoy
 * son los hechos de abajo, que salen del código de esta versión.
 */
export function DocumentoEnRevision({ titulo }: { titulo: string }) {
  return (
    <div>
      <Encabezado titulo={titulo} />
      <div className="space-y-4 px-4">
        <p className="inline-flex rounded-full border border-ambar/40 bg-ambar/10 px-3 py-1 text-xs font-semibold text-ambar">
          Borrador en revisión legal
        </p>
        <p className="text-sm leading-relaxed text-suave">
          El texto definitivo se publicará en esta misma dirección cuando lo apruebe la revisión
          legal.
        </p>
        <section className="space-y-2">
          <h2 className="etiqueta-seccion">Lo que hace la app hoy</h2>
          <ul className="tarjeta space-y-2 p-4">
            {[
              "Tus reportes, tu Círculo y tu alias se guardan en este teléfono, no en un servidor nuestro.",
              "La ubicación para los hospitales cercanos se calcula en tu teléfono y no se envía a nadie.",
              "Entrar con Google sirve para evitar avisos falsos. Tu nombre y tu correo no se publican en el mapa.",
              "Puedes borrar todo lo guardado en tu teléfono cuando quieras.",
            ].map((linea) => (
              <li key={linea} className="flex gap-2 text-xs leading-relaxed text-suave">
                <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-tenue" />
                {linea}
              </li>
            ))}
          </ul>
        </section>
        <Link
          href="/borrar-cuenta"
          className="toque flex items-center justify-center rounded-xl border border-borde text-sm font-medium text-suave"
        >
          Borrar mis datos
        </Link>
        <Link
          href="/"
          className="toque flex items-center justify-center rounded-xl bg-superficie-alta text-sm font-medium text-texto"
        >
          Volver al inicio
        </Link>
      </div>
    </div>
  );
}
