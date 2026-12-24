import Link from "next/link";
import { Encabezado } from "@/components/ui/Encabezado";

/**
 * Términos y Privacidad mientras la revisión legal no los apruebe: la dirección ya existe y
 * dice su estado, pero el texto del borrador no se publica. Lo que sí se puede afirmar hoy
 * son los hechos que recibe, que salen de `src/lib/privacidad-datos.ts` y del código.
 */
export interface SeccionDeHechos {
  titulo: string;
  lineas: readonly string[];
}

function Lista({ lineas }: { lineas: readonly string[] }) {
  return (
    <ul className="tarjeta space-y-2 p-4">
      {lineas.map((linea) => (
        <li key={linea} className="flex gap-2 text-xs leading-relaxed text-suave">
          <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-tenue" />
          {linea}
        </li>
      ))}
    </ul>
  );
}

export function DocumentoEnRevision({
  titulo,
  secciones,
}: {
  titulo: string;
  secciones: readonly SeccionDeHechos[];
}) {
  return (
    <div>
      <Encabezado titulo={titulo} />
      <div className="space-y-4 px-4">
        <p className="inline-flex rounded-full border border-ambar/40 bg-ambar/10 px-3 py-1 text-xs font-semibold text-ambar">
          Borrador en revisión legal
        </p>
        <p className="text-sm leading-relaxed text-suave">
          El texto definitivo se publicará en esta misma dirección cuando lo apruebe la revisión
          legal. Mientras tanto, esto es lo que la app hace hoy.
        </p>
        {secciones.map((s) => (
          <section key={s.titulo} className="space-y-2">
            <h2 className="etiqueta-seccion">{s.titulo}</h2>
            <Lista lineas={s.lineas} />
          </section>
        ))}
        <Link
          href="/borrar-cuenta"
          className="toque flex items-center justify-center rounded-xl border border-borde-control text-sm font-medium text-suave"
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
