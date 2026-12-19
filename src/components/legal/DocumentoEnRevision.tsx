import Link from "next/link";
import { Encabezado } from "@/components/ui/Encabezado";
import { VERSION_TERMINOS } from "@/lib/api/contrato";

/**
 * Terminos y Privacidad mientras la revision legal no los apruebe (ADR-108): la URL ya
 * existe y dice su estado, pero el texto del borrador no se publica.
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
          El texto definitivo se publicara en esta misma direccion cuando lo apruebe la
          revision legal. Version actual: <span className="font-mono">{VERSION_TERMINOS}</span>.
        </p>
        <p className="text-sm leading-relaxed text-suave">
          Puedes descargar tus datos desde Cuenta y borrarlos cuando quieras.
        </p>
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
