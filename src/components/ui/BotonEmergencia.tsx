/**
 * Llamar al 105, 116 o 106. Es lo único que lleva el rojo relleno (con su vista previa), ningún
 * estilo lo cambia (ADR-118) y no se mueve ni se anima: solo cambia de brillo al tocarlo (ADR-122).
 */
export function BotonEmergencia({ numero, nombre }: { numero: string; nombre: string }) {
  return (
    <a
      href={`tel:${numero}`}
      aria-label={`${numero} ${nombre}: llamar`}
      className="toque flex min-w-0 flex-col items-center justify-center rounded-xl border-2 border-borde-emergencia bg-emergencia px-1.5 py-2.5 text-sobre-emergencia accion-inmediata"
    >
      <span className="text-lg font-bold leading-none">{numero}</span>{" "}
      <span className="mt-1 text-center text-xs leading-none [overflow-wrap:anywhere]">
        {nombre}
      </span>
    </a>
  );
}
