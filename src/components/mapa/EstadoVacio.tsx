import type { ReactNode } from "react";
import { Icono, type NombreIcono } from "@/components/ui/Icono";

/**
 * La celda hexagonal de la marca, para decir «aquí no hay nada». El núcleo la reserva para celdas y
 * estados vacíos (docs/design-system/DESIGN.md). El trazo es el gris tenue del estilo elegido y no el
 * `marca.hex` fijo, que aún no tiene variable. No es el logo: ese no se redibuja. Es decorativa; lo
 * que pasa lo dice el texto de al lado.
 */
export function CeldaVacia({ icono, className = "" }: { icono: NombreIcono; className?: string }) {
  return (
    <span aria-hidden="true" className={`relative grid h-16 w-16 place-items-center text-tenue ${className}`}>
      <svg
        viewBox="0 0 64 64"
        fill="none"
        strokeWidth="2"
        strokeLinejoin="round"
        className="absolute inset-0 h-full w-full stroke-tenue opacity-50"
      >
        <path d="M32 2 58 17V47L32 62 6 47V17Z" />
      </svg>
      <Icono nombre={icono} className="h-6 w-6" />
    </span>
  );
}

/** Una lista sin nada que mostrar: la celda y, debajo, por qué está vacía. */
export function EstadoVacio({ icono, children }: { icono: NombreIcono; children: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-4 px-4 py-8 text-center">
      <CeldaVacia icono={icono} />
      <p className="text-base leading-relaxed text-tenue">{children}</p>
    </div>
  );
}
