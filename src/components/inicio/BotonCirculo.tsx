"use client";

import { useSession } from "next-auth/react";
import { useCirculo } from "@/components/proveedores/CirculoProvider";
import { useGoogleDisponible } from "@/components/proveedores/SesionProvider";
import { BotonEnlace } from "@/components/ui/BotonEnlace";

/**
 * «Crear mi Círculo», o «Ver mi Círculo» si quien entró ya tiene a alguien en el suyo (V2-135).
 *
 * Mientras no se sabe de quién es la lista dice «Mi Círculo» (V2-143). Los tres textos ocupan el mismo sitio, así
 * la tarjeta mide igual antes, después y con cualquiera de ellos.
 */
export function BotonCirculo() {
  const { contactos, listo } = useCirculo();
  const { status } = useSession();
  const googleDisponible = useGoogleDisponible();
  // Sin sesión no hay lista que leer: no queda nada por esperar.
  const porSaber = !listo && !(googleDisponible && status === "unauthenticated");
  const tiene = contactos.length > 0;

  return (
    <BotonEnlace href="/circulo" variante="secundario" className="mt-3">
      <span className="grid justify-items-center *:col-start-1 *:row-start-1">
        <span className={porSaber ? undefined : "invisible"}>Mi Círculo</span>
        <span className={porSaber || tiene ? "invisible" : undefined}>Crear mi Círculo</span>
        <span className={porSaber || !tiene ? "invisible" : undefined}>Ver mi Círculo</span>
      </span>
    </BotonEnlace>
  );
}
