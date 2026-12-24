import { LlamadaUrgente } from "@/components/emergencia/LlamadaUrgente";
import { CeldaVacia } from "@/components/mapa/EstadoVacio";
import { BotonEnlace } from "@/components/ui/BotonEnlace";

export const metadata = { title: "Esta página no existe" };

export default function NoEncontrado() {
  return (
    <div className="flex min-h-[70dvh] flex-col items-center justify-center px-4 py-8 text-center">
      <CeldaVacia icono="mapa" />
      <h1 className="mt-4 text-lg font-semibold text-texto">Esta página no existe</h1>

      <LlamadaUrgente className="mt-4 w-full max-w-xs text-left" />
      <p className="mt-1.5 max-w-xs text-sm leading-relaxed text-suave">
        El enlace está roto o la pantalla se movió. Vuelve al inicio y sigue desde ahí.
      </p>
      <BotonEnlace
        href="/"
        variante="secundario"
        className="mt-6"
      >
        Ir al inicio
      </BotonEnlace>
    </div>
  );
}
