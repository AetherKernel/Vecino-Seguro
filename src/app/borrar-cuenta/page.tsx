import type { Metadata } from "next";
import Link from "next/link";
import { AccesoBorrarCuenta } from "@/components/cuenta/AccesoBorrarCuenta";
import { Encabezado } from "@/components/ui/Encabezado";
import { Aviso } from "@/components/ui/primitivos";
import { CONFIG } from "@/lib/config";
import { loQueNoSeBorra } from "@/lib/privacidad-datos";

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
  const modoApi = CONFIG.modoRegistro === "api";

  return (
    <div>
      <Encabezado titulo="Borrar mi cuenta" />
      <div className="space-y-4 px-4">
        {listo === "1" ? (
          <>
            <div role="status">
              <Aviso tono="exito" icono="check">
                Listo: borramos tus datos de este teléfono.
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
              {modoApi
                ? "Borrar tu cuenta elimina de verdad tus avisos, tus confirmaciones, los reportes que hiciste sobre avisos ajenos y lo que aceptaste. Tu cuenta de Google sigue igual."
                : "En esta versión tus avisos viven solo en este teléfono: borrar tu cuenta elimina tus reportes, tu Círculo, tu alias y lo que la app recuerda aquí. Tu cuenta de Google sigue igual."}
            </p>
            <AccesoBorrarCuenta />
            <section className="space-y-2">
              <h2 className="etiqueta-seccion">Lo que no se borra desde aquí</h2>
              <ul className="tarjeta space-y-2 p-4">
                {loQueNoSeBorra(modoApi).map((linea) => (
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
