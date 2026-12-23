import { Icono } from "@/components/ui/Icono";

interface Props {
  /** El reporte quedo solo en este telefono (registro simulado). */
  soloLocal: boolean;
  zonaNombre: string;
}

/** Confirmacion del envio. En modo local no promete que alguien mas lo vea. */
export function CabeceraResultado({ soloLocal, zonaNombre }: Props) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-marca/40 bg-marca/10 p-4">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-marca text-sobre-marca">
        <Icono nombre="check" className="h-6 w-6" />
      </span>
      <div>
        <p className="text-sm font-semibold text-texto">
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
