import Link from "next/link";
import { Encabezado } from "@/components/ui/Encabezado";
import { VERSION_TERMINOS } from "@/lib/api/contrato";

/**
 * Terminos y Privacidad mientras la revision legal no los apruebe (ADR-108): la URL ya
 * existe y dice su estado, pero el texto del borrador no se publica.
 */
export interface SeccionDeHechos {
  titulo: string;
  lineas: readonly string[];
}

export function DocumentoEnRevision({
  titulo,
  secciones = [],
}: {
  titulo: string;
  secciones?: readonly SeccionDeHechos[];
}) {
  return (
    <div>
      <Encabezado titulo={titulo} />
      <div className="space-y-4 px-4">
        <p className="inline-flex rounded-full border border-ambar/40 bg-ambar/10 px-3 py-1 text-xs font-semibold text-ambar">
          Borrador en revisión legal
        </p>
        <p className="text-sm leading-relaxed text-suave">
          El texto definitivo se publicará en esta misma dirección cuando lo apruebe la
          revisión legal. Versión actual: <span className="font-mono">{VERSION_TERMINOS}</span>.
        </p>
        <p className="text-sm leading-relaxed text-suave">
          Puedes descargar tus datos desde Cuenta y borrarlos cuando quieras.
        </p>
        {secciones.map((s) => (
          <section key={s.titulo} className="space-y-2">
            <h2 className="etiqueta-seccion">{s.titulo}</h2>
            <ul className="tarjeta space-y-2 p-4">
              {s.lineas.map((linea) => (
                <li key={linea} className="flex gap-2 text-xs leading-relaxed text-suave">
                  <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-tenue" />
                  {linea}
                </li>
              ))}
            </ul>
          </section>
        ))}
        <Link
          href="/borrar-cuenta"
          className="toque flex items-center justify-center rounded-xl border border-borde text-sm font-medium text-suave"
        >
          Borrar mi cuenta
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
