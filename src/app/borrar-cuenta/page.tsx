import type { Metadata } from "next";
import Link from "next/link";
import { BorrarDatosLocales } from "@/components/cuenta/BorrarDatosLocales";
import { Encabezado } from "@/components/ui/Encabezado";
import { Aviso } from "@/components/ui/primitivos";
import { CONFIG } from "@/lib/config";
import { loQueNoSeBorra } from "@/lib/privacidad-datos";

export const metadata: Metadata = {
  title: "Borrar mis datos",
  alternates: { canonical: "/borrar-cuenta" },
};

/**
 * Página pública para borrar lo que la app guarda en el teléfono, sin tener que entrar.
 * No hay una cuenta tuya en un servidor propio: lo que se borra es lo del teléfono; lo que no
 * se alcanza desde aquí se dice aparte (`loQueNoSeBorra`).
 */
export default async function PaginaBorrarCuenta({
  searchParams,
}: {
  searchParams: Promise<{ listo?: string }>;
}) {
  const { listo } = await searchParams;

  return (
    <div>
      <Encabezado titulo="Borrar mis datos" />
      <div className="space-y-4 px-4">
        {listo === "1" ? (
          <>
            <div role="status">
              <Aviso tono="exito" icono="check">
                Listo: borramos lo que la app tenía guardado en este teléfono.
              </Aviso>
            </div>
            <Link
              href="/"
              className="toque flex items-center justify-center rounded-xl bg-superficie-alta text-sm font-medium text-texto"
            >
              Volver al inicio
            </Link>
          </>
        ) : (
          <>
            <p className="text-sm leading-relaxed text-suave">
              Se borran tus reportes, tu Círculo, tu nombre de usuario inventado y lo que la app
              recuerda en este teléfono. Si habías entrado con Google, también cerramos la
              sesión; si vuelves a entrar, tu nombre de usuario inventado será el mismo.
            </p>
            <p className="text-sm leading-relaxed text-suave">
              No tenemos una cuenta tuya en un servidor propio, así que no hay nada más que
              borrar de nuestro lado. Si compartiste tu ubicación con tu Círculo, el sobre cifrado
              se borra solo en menos de 15 minutos.
            </p>
            <BorrarDatosLocales />
            <section className="space-y-2">
              <h2 className="etiqueta-seccion">Lo que no se borra desde aquí</h2>
              <ul className="tarjeta space-y-2 p-4">
                {loQueNoSeBorra(CONFIG.modoCadena).map((linea) => (
                  <li key={linea} className="flex gap-2 text-xs leading-relaxed text-suave">
                    <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-tenue" />
                    {linea}
                  </li>
                ))}
              </ul>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
