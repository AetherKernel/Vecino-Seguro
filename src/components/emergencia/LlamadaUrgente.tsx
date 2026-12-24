import { LlamarEmergencia } from "@/components/emergencia/LlamarEmergencia";

/**
 * Los tres numeros con una linea que los presenta, para las pantallas donde alguien en
 * peligro podria quedarse sin salida: abrir Reportar (con o sin sesion) y las pantallas de
 * error. No promete que la app avise a nadie: la llamada sale del telefono.
 */
export function LlamadaUrgente({ className = "" }: { className?: string }) {
  return (
    <section aria-label="Emergencias" className={`space-y-2 ${className}`}>
      <p className="text-sm font-semibold text-texto">Si estás en peligro, llama ahora.</p>
      <LlamarEmergencia />
    </section>
  );
}
