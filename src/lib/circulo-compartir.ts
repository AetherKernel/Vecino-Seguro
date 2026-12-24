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

/** Cómo terminó el último envío a una persona. «efimero»: el canal no asegura que le llegue. */
export interface EnvioAlCirculo {
  resultado: "ok" | "efimero" | "fallo";
  /** Cuándo se intentó, epoch ms. */
  en: number;
}

/** Más de cuatro latidos sin un envío bueno: ya no se puede decir que se comparte. */
export const ENVIO_RECIENTE_MS = 90_000;

export type EstadoDeEnvio = "enviando" | "enviada" | "efimero" | "falla";

/**
 * Lo que se le puede decir a quien comparte, persona por persona. «Enviada» exige que el canal haya
 * recibido una posición hace poco: ni aceptar, ni tener GPS, ni un envío viejo alcanzan.
 */
export function estadoDeEnvio(
  envio: EnvioAlCirculo | undefined,
  otorgadoEn: number,
  ahora: number,
): EstadoDeEnvio {
  // Lo que se envió con un permiso anterior al mismo vínculo no dice nada de este.
  if (!envio || envio.en < otorgadoEn) return "enviando";
  if (envio.resultado === "fallo" || ahora - envio.en > ENVIO_RECIENTE_MS) return "falla";
  return envio.resultado === "efimero" ? "efimero" : "enviada";
}

/** Anota el resultado de un envío. Uno viejo que llega tarde no tapa al más reciente. */
export function anotarEnvio(
  previos: Readonly<Record<string, EnvioAlCirculo>>,
  vinculoId: string,
  envio: EnvioAlCirculo,
): Record<string, EnvioAlCirculo> {
  const previo = previos[vinculoId];
  return previo && previo.en > envio.en ? previos : { ...previos, [vinculoId]: envio };
}

/**
 * Lo que lee quien va a compartir, después del alias de la otra persona y antes de aceptar. Los
 * avisos se redondean a ~110 m; el Círculo no. Los 15 minutos son `FRESCURA_UBICACION_MS`: quien ya
 * recibió un punto lo conserva ese rato. «Dejar de compartir» sí lo borra.
 */
export const TEXTO_UBICACION_EXACTA =
  "verá tu ubicación exacta, no una zona aproximada, mientras tengas la app abierta. Si la cierras o se acaba el tiempo, tu último punto puede seguir viéndose unos 15 minutos más.";

/** Cómo volver a activar la ubicación cuando el navegador ya la bloqueó. */
export const PASOS_PARA_ACTIVAR_UBICACION =
  "Toca el candado de la barra de direcciones, entra a «Permisos», pon «Ubicación» en «Permitir» y vuelve a abrir esta página.";
