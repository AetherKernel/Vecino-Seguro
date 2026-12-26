import { Crece } from "@/components/movimiento/Crece";
import { Icono } from "@/components/ui/Icono";

interface Props {
  /** El reporte quedo solo en este telefono (registro simulado). */
  soloLocal: boolean;
  zonaNombre: string;
}

/** Confirmacion del envio. En modo local no promete que alguien mas lo vea. */
export function CabeceraResultado({ soloLocal, zonaNombre }: Props) {
  return (
    <div data-quieto className="flex items-center gap-3 rounded-2xl border border-exito/40 bg-exito/10 p-4">
      <Crece className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-exito text-sobre-exito">
        <Icono nombre="check" className="h-6 w-6" />
      </Crece>
      <div>
        <p className="text-base font-semibold text-texto">
          {soloLocal ? "Reporte guardado" : "Reporte publicado"}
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
