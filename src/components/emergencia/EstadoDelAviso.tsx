import { Aviso } from "@/components/ui/primitivos";
import { autoridadAvisada } from "@/lib/emergencias";

interface Props {
  folio: string | null;
  simulado: boolean;
  aceptado?: boolean;
  /** Detalle de por que no salio, cuando lo hay. */
  motivo?: string;
}

/** Que paso con el aviso a la autoridad (ADR-111). El folio solo se muestra si llego. */
export function EstadoDelAviso({ folio, simulado, aceptado, motivo }: Props) {
  if (folio && autoridadAvisada({ simulado, aceptado })) {
    return (
      <Aviso tono="info" icono="megafono">
        Aviso escalado con folio <span className="font-mono">{folio}</span>.
      </Aviso>
    );
  }

  return (
    <div role="alert">
      <Aviso tono="alerta" icono="alerta">
        <strong>La autoridad NO fue avisada.</strong> Si necesitas ayuda, llama ahora.
        {motivo ? <span className="mt-1 block">{motivo}</span> : null}
      </Aviso>
    </div>
  );
}
