import { vigenciaDe, type OtorgamientoCirculo } from "./circulo-vinculos";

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

/** Distingue cada vez que se acepta compartir: renovar el mismo vínculo cuenta como nueva. */
export const claveDePrimerEnvio = (o: Pick<OtorgamientoCirculo, "vinculoId" | "otorgadoEn">) =>
  `${o.vinculoId}:${o.otorgadoEn}`;

/**
 * Con quién compartes y todavía no recibió ninguna posición tuya. A esos se les envía en cuanto
 * hay GPS, sin esperar al latido de 20 s; a los demás les toca con el latido, para que cada
 * lectura del GPS no gaste el límite de escrituras del canal.
 */
export function pendientesDePrimerEnvio(
  otorgamientos: readonly OtorgamientoCirculo[],
  enviados: ReadonlySet<string>,
  hayPosicion: boolean,
  ahora: number,
): OtorgamientoCirculo[] {
  if (!hayPosicion) return [];
  return otorgamientos.filter(
    (o) => vigenciaDe(o, ahora) === "activo" && !enviados.has(claveDePrimerEnvio(o)),
  );
}

/**
 * Lo que lee quien va a compartir, después del alias de la otra persona y antes de aceptar. Los
 * avisos se redondean a ~110 m; el Círculo no.
 */
export const TEXTO_UBICACION_EXACTA =
  "verá tu ubicación exacta, no una zona aproximada, mientras tengas la app abierta.";

/** Cómo volver a activar la ubicación cuando el navegador ya la bloqueó. */
export const PASOS_PARA_ACTIVAR_UBICACION =
  "Toca el candado de la barra de direcciones, entra a «Permisos», pon «Ubicación» en «Permitir» y vuelve a abrir esta página.";
