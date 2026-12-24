/**
 * Qué decirle a quien aceptó compartir su ubicación (V1-009).
 *
 * Aceptar solo da permiso a la otra persona; la posición sale únicamente cuando el teléfono
 * ya sabe dónde está. Mientras no salga ninguna, la pantalla no puede decir «compartes»: hay
 * que decir cuál es el motivo y qué hacer.
 */

/** Los estados de la ubicación del teléfono (UbicacionProvider), sin importar el componente. */
export type EstadoDeLaUbicacion =
  "inactiva" | "buscando" | "lista" | "denegada" | "no_soportada" | "error";

export type EstadoDeCompartir =
  "compartiendo" | "esperando_permiso" | "bloqueada" | "no_disponible";

export function estadoDeCompartir(
  estado: EstadoDeLaUbicacion,
  hayPosicion: boolean,
): EstadoDeCompartir {
  if (hayPosicion) return "compartiendo";
  switch (estado) {
    case "denegada":
      return "bloqueada";
    case "no_soportada":
    case "error":
      return "no_disponible";
    default:
      return "esperando_permiso";
  }
}

/** Cómo volver a activar la ubicación cuando el navegador ya la bloqueó. */
export const PASOS_PARA_ACTIVAR_UBICACION =
  "Toca el candado de la barra de direcciones, entra a «Permisos», pon «Ubicación» en «Permitir» y vuelve a abrir esta página.";
