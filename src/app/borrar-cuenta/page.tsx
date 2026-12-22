import type { Metadata } from "next";
import Link from "next/link";
import { BorrarDatosLocales } from "@/components/cuenta/BorrarDatosLocales";
import { Encabezado } from "@/components/ui/Encabezado";
import { Aviso } from "@/components/ui/primitivos";

export const metadata: Metadata = {
  title: "Borrar mis datos",
  alternates: { canonical: "/borrar-cuenta" },
};

/**
 * Página pública para borrar lo que la app guarda en el teléfono, sin tener que entrar.
 * Es lo único que hay que borrar: no hay una copia de tus reportes en un servidor.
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
              Se borran tus reportes, tu Círculo, tu alias y lo que la app recuerda en este
              teléfono. Si habías entrado con Google, también cerramos la sesión; tu cuenta de
              Google sigue igual. Si compartiste tu ubicación con alguien del Círculo, esa copia
              cifrada caduca sola en pocos minutos. Lo que otra persona ya vio o guardó en su
              teléfono no lo podemos borrar desde aquí.
            </p>
            <BorrarDatosLocales />
          </>
        )}
      </div>
    </div>
  );
}
