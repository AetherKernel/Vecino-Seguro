import { BotonEmergencia } from "@/components/ui/BotonEmergencia";
import { TELEFONOS_EMERGENCIA } from "@/lib/emergencias";

/** Llamada directa desde el telefono: no depende de la red de Vecino Seguro. */
export function LlamarEmergencia() {
  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,4.25rem),1fr))] gap-2" aria-label="Llamar a emergencias">
      {TELEFONOS_EMERGENCIA.map((t) => (
        <BotonEmergencia key={t.numero} numero={t.numero} nombre={t.nombre} />
      ))}
    </div>
  );
}
