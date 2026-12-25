"use client";

import { BotonEnlace } from "@/components/ui/BotonEnlace";
import { AVISO_COMPLEMENTA } from "@/lib/emergencias";

const ENLACES_LEGALES = [
  { href: "/terminos", texto: "Términos" },
  { href: "/privacidad", texto: "Privacidad" },
  { href: "/borrar-cuenta", texto: "Borrar mi cuenta" },
] as const;

/**
 * Aviso obligatorio del núcleo y enlaces legales, al pie de cada página.
 *
 * Es de cliente a propósito: si el layout, que es de servidor, usa `Link` directamente, Next lo
 * busca en los trozos de otra página. Sin red, ese fallo tumba el layout entero y `error.tsx` no
 * llega a atraparlo.
 */
export function PieLegal() {
  return (
    <>
      <p className="mt-4 text-center text-base leading-relaxed text-suave">{AVISO_COMPLEMENTA}</p>
      <nav aria-label="Legal" className="mt-2 flex flex-wrap justify-center gap-x-4">
        {ENLACES_LEGALES.map((e) => (
          <BotonEnlace key={e.href} href={e.href} variante="texto">
            {e.texto}
          </BotonEnlace>
        ))}
      </nav>
    </>
  );
}
