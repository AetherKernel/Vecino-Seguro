import type { Ref } from "react";
import { Aviso } from "@/components/ui/primitivos";

/** Por qué no se abrió Google, junto al botón que se tocó. Lo da `useEntrarConGoogle`. */
export function FalloDeGoogle({
  fallo,
  ref,
  className = "",
}: {
  fallo: { texto: string } | null;
  ref: Ref<HTMLDivElement>;
  className?: string;
}) {
  if (!fallo) return null;
  return (
    <div ref={ref} role="alert" className={`scroll-mt-4 text-left ${className}`}>
      <Aviso tono="alerta" icono="alerta">
        {fallo.texto}
      </Aviso>
    </div>
  );
}
