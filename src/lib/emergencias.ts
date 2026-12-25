/**
 * Telefonos de emergencia del Peru y la regla de cuando se puede decir que la autoridad
 * fue avisada (ADR-111).
 *
 * Numeros: Plan Tecnico Fundamental de Numeracion del MTC (servicios especiales basicos,
 * publicado por Osiptel): 105 Policia, 106 SAMU, 116 Bomberos.
 */
export const TELEFONOS_EMERGENCIA = [
  { numero: "105", nombre: "Policía" },
  { numero: "116", nombre: "Bomberos" },
  { numero: "106", nombre: "SAMU" },
] as const;

/** Aviso obligatorio del núcleo de diseño, tal cual (docs/design-system/DESIGN.md). No se reescribe. */
export const AVISO_COMPLEMENTA =
  "Vecino Seguro complementa al serenazgo, no lo reemplaza. Emergencias: 105.";

/**
 * Solo un envio real y aceptado cuenta como aviso. Un envio simulado, rechazado o sin
 * dato (avisos guardados antes de esta regla) NO llego a nadie.
 */
export function autoridadAvisada(aviso: { simulado: boolean; aceptado?: boolean }): boolean {
  return aviso.simulado === false && aviso.aceptado === true;
}
