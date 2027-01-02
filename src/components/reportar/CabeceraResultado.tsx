import { Crece } from "@/components/movimiento/Crece";
import { Icono } from "@/components/ui/Icono";

interface Props {
  /** El reporte quedo solo en este telefono (registro simulado). */
  soloLocal: boolean;
  zonaNombre: string;
  /** Había quedado en duda y se reconoció en la lista. */
  yaHabiaSalido?: boolean;
}

/** Confirmacion del envio. En modo local no promete que alguien mas lo vea. */
export function CabeceraResultado({ soloLocal, zonaNombre, yaHabiaSalido }: Props) {
  return (
    <div data-quieto className="flex flex-wrap items-center gap-3 rounded-2xl border border-exito/40 bg-exito/10 p-4">
      <Crece className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-exito text-sobre-exito">
        <Icono nombre="check" className="h-6 w-6" />
      </Crece>
      {/* Con letra grande el texto baja de renglón en vez de salirse de la tarjeta. */}
      <div className="min-w-[min(100%,9rem)] flex-1">
        <p className="text-base font-semibold text-texto">
          {soloLocal ? "Aviso guardado" : yaHabiaSalido ? "Tu aviso sí salió" : "Aviso publicado"}
        </p>
        <p className="text-xs text-suave">
          {soloLocal
            ? "Quedó solo en este teléfono: tus vecinos todavía no lo ven."
            : `La red vecinal de ${zonaNombre} ya lo puede ver.`}
        </p>
      </div>
    </div>
  );
}
