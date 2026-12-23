import { TELEFONOS_EMERGENCIA } from "@/lib/emergencias";

/** Llamada directa desde el telefono: no depende de la red de Vecino Seguro. */
export function LlamarEmergencia() {
  return (
    <div className="grid grid-cols-3 gap-2" aria-label="Llamar a emergencias">
      {TELEFONOS_EMERGENCIA.map((t) => (
        <a
          key={t.numero}
          href={`tel:${t.numero}`}
          aria-label={`${t.numero} ${t.nombre}: llamar`}
          className="toque flex flex-col items-center justify-center rounded-xl border-2 border-borde-emergencia bg-emergencia px-2 py-2.5 text-sobre-emergencia transition active:scale-[0.98]"
        >
          <span className="text-lg font-bold leading-none">{t.numero}</span>{" "}
          <span className="mt-1 text-xs leading-none">{t.nombre}</span>
        </a>
      ))}
    </div>
  );
}
