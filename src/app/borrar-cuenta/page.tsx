import type { Metadata } from "next";
import { AccesoBorrarCuenta } from "@/components/cuenta/AccesoBorrarCuenta";
import { BotonEnlace } from "@/components/ui/BotonEnlace";
import { Encabezado } from "@/components/ui/Encabezado";
import { Aviso, Tarjeta, TituloSeccion } from "@/components/ui/primitivos";
import { CONFIG } from "@/lib/config";
import { loQueNoSeBorra, textoBorradoListo } from "@/lib/privacidad-datos";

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
  const borrado = listo === "cuenta" || listo === "telefono" ? listo : null;

  return (
    <div>
      <Encabezado titulo="Borrar mi cuenta" />
      <div className="space-y-4 px-4">
        {borrado ? (
          <>
            <div role="status">
              <Aviso tono="exito" icono="check">
                {textoBorradoListo(borrado, modoApi)}
              </Aviso>
            </div>
            <BotonEnlace
              href="/"
              variante="secundario"
            >
              Volver al inicio
            </BotonEnlace>
          </>
        ) : (
          <>
            <p className="text-sm leading-relaxed text-suave">
              {modoApi
                ? "Borrar tu cuenta elimina de verdad tus avisos, tus confirmaciones, las denuncias que hiciste sobre avisos de otros y lo que aceptaste. Tu cuenta de Google sigue igual."
                : "En esta versión tus avisos viven solo en este teléfono: borrar tu cuenta los elimina, junto con tu Círculo, tu alias y lo que la app recuerda aquí. Tu cuenta de Google sigue igual."}
            </p>
            <AccesoBorrarCuenta />
            <section className="space-y-2">
              <TituloSeccion>Lo que no se borra desde aquí</TituloSeccion>
              <Tarjeta como="ul" className="space-y-2">
                {loQueNoSeBorra(modoApi).map((linea) => (
                  <li key={linea} className="flex gap-2 text-xs leading-relaxed text-suave">
                    <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-tenue" />
                    {linea}
                  </li>
                ))}
              </Tarjeta>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
