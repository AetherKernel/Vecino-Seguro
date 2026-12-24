import Link from "next/link";

/**
 * «Acerca de · Privacidad · Términos» al pie. Cada enlace mide al menos 44 px de alto: son los
 * enlaces legales que hay que poder tocar con el dedo (V1-016).
 */
export function EnlacesLegales({ conAcerca = true }: { conAcerca?: boolean }) {
  const clase = "toque inline-flex items-center justify-center px-3 underline";
  return (
    <nav
      aria-label="Información legal"
      className="flex flex-wrap items-center justify-center text-xs text-suave"
    >
      {conAcerca ? (
        <Link href="/acerca" className={clase}>
          Acerca de
        </Link>
      ) : null}
      <Link href="/privacidad" className={clase}>
        Privacidad
      </Link>
      <Link href="/terminos" className={clase}>
        Términos
      </Link>
    </nav>
  );
}
