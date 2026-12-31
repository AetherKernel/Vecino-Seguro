import Link from "next/link";
import type { ComponentProps } from "react";
import { clasesDeBoton, type Apariencia } from "./Boton";

/** Enlace con aspecto de botón. Lo de fuera de la app (http, tel) es un `<a>`; lo demás, `Link`. */
export function BotonEnlace({
  href,
  variante,
  tamano,
  className,
  onNavigate,
  ...resto
}: Omit<ComponentProps<"a">, "href"> &
  Apariencia & {
    href: string;
    /** Solo dentro de la app, al cambiar de pantalla; no al abrir otra pestaña. */
    onNavigate?: () => void;
  }) {
  const clases = clasesDeBoton(variante, tamano, className);
  return /^(https?|tel):/.test(href) ? (
    <a {...resto} href={href} className={clases} />
  ) : (
    <Link {...resto} href={href} onNavigate={onNavigate} className={clases} />
  );
}
