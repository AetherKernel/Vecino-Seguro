import { Boton } from "@/components/ui/Boton";
import { Tarjeta } from "@/components/ui/primitivos";

/** «¿Vives en …?»: el distrito sale de la ubicación ya permitida y no se guarda hasta que se confirma (ADR-169). */
export function PropuestaDeDistrito({
  distrito,
  margen,
  onConfirmar,
  onElegirOtro,
}: {
  distrito: string;
  /** «puede fallar por unos 3 km», si la ubicación es imprecisa. */
  margen: string | null;
  onConfirmar: () => void;
  onElegirOtro: () => void;
}) {
  return (
    <Tarjeta como="div" className="space-y-3">
      <div>
        <h3 className="text-base font-semibold text-texto">¿Vives en {distrito}?</h3>
        <p className="mt-0.5 text-base leading-relaxed text-suave">
          Lo proponemos por tu ubicación de ahora, y puedes estar de paso. Se guarda solo en tu teléfono.
        </p>
        {margen ? (
          <p className="mt-1 text-base leading-relaxed text-ambar">Tu ubicación es aproximada: {margen}.</p>
        ) : null}
      </div>
      <Boton variante="secundario" className="w-full" onClick={onConfirmar}>
        Sí, vivo ahí
      </Boton>
      <button type="button" onClick={onElegirOtro} className="toque w-full text-sm font-medium text-suave underline">
        Elegir otro distrito
      </button>
    </Tarjeta>
  );
}
