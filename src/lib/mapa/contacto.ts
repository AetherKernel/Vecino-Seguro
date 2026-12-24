/**
 * El marcador de un contacto del Círculo. Uno con un aviso cerca lleva además un «!» en la esquina:
 * el rojo solo no basta, y con movimiento reducido el latido no se ve. Los demás van con el color del
 * texto y no en ámbar, que se parece al rojo y a Infraestructura (ADR-129).
 */

const ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" };

/** «!» de `fondo` sobre `alerta`, con borde de `fondo`: ese par pasa 4,5:1. */
const SENAL_DE_RIESGO =
  '<span aria-hidden="true" class="absolute -right-2 -top-2 grid h-[18px] w-[18px] place-items-center rounded-full border-2 border-fondo bg-alerta text-[12px] font-extrabold leading-none text-fondo">!</span>';

/** El disco de 28 px con la inicial. Va dentro de `area-toque-contacto`, el área de toque de 44 px (V1-017). */
export function htmlDeContacto(nombre: string, enRiesgo: boolean): string {
  const inicial = ([...nombre.trim()][0] ?? "?").toUpperCase().replace(/[&<>"]/g, (c) => ESCAPES[c]!);
  const color = enRiesgo ? "var(--color-alerta)" : "var(--color-texto)";
  const clases = `marcador-contacto relative${enRiesgo ? " marcador-contacto-alerta" : ""}`;
  return `<div class="${clases}" style="--color-contacto:${color}">${inicial}${enRiesgo ? SENAL_DE_RIESGO : ""}</div>`;
}

/** Ancho del borde del radio de aviso, en px: con un aviso dentro va más grueso, no solo rojo. */
export const BORDE_RADIO = { contacto: 1.5, alerta: 3.5 } as const;
