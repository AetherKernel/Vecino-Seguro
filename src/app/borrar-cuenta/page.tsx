import type { Metadata } from "next";
import Link from "next/link";
import { AccesoBorrarCuenta } from "@/components/cuenta/AccesoBorrarCuenta";
import { Encabezado } from "@/components/ui/Encabezado";
import { Aviso } from "@/components/ui/primitivos";

export const metadata: Metadata = {
  title: "Borrar mi cuenta",
  alternates: { canonical: "/borrar-cuenta" },
};

/**
 * Pagina publica para borrar la cuenta sin tener la app instalada (ADR-108; Google Play
 * la pide). Entrar con Google solo sirve para saber de quien son los datos.
 */
export default async function PaginaBorrarCuenta({
  searchParams,
}: {
  searchParams: Promise<{ listo?: string }>;
}) {
  const { listo } = await searchParams;

  return (
    <div>
      <Encabezado titulo="Borrar mi cuenta" />
      <div className="space-y-4 px-4">
        {listo === "1" ? (
          <>
            <div role="status">
              <Aviso tono="exito" icono="check">
                Listo: borramos tus datos y cerramos tu sesion.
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
              Borrar tu cuenta elimina de verdad tus avisos, tus confirmaciones, los reportes
              que hiciste sobre avisos ajenos y lo que aceptaste. Tu cuenta de Google sigue
              igual. En el registro encadenado queda una huella que ya no se puede asociar a
              nada.
            </p>
            <AccesoBorrarCuenta />
          </>
        )}
      </div>
    </div>
  );
}
