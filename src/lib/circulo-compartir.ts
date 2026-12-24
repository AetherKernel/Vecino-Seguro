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
 * Cómo terminó el último envío a una persona. «no_disponible»: no hay canal detrás de /api.
 * «sin_vinculo»: el canal no conoce ese vínculo, que es de la versión anterior.
 */
export interface EnvioAlCirculo {
  resultado: "ok" | "no_disponible" | "sin_vinculo" | "fallo";
  /** Cuándo se intentó, epoch ms. */
  en: number;
}

/** Más de cuatro latidos sin un envío bueno: ya no se puede decir que se comparte. */
export const ENVIO_RECIENTE_MS = 90_000;

export type EstadoDeEnvio = "enviando" | "enviada" | "no_disponible" | "sin_vinculo" | "falla";

/**
 * Lo que se le puede decir a quien comparte, persona por persona. «Enviada» exige que el canal haya
 * recibido una posición hace poco: ni aceptar, ni tener GPS, ni un envío viejo alcanzan.
 */
export function estadoDeEnvio(envio: EnvioAlCirculo | undefined, ahora: number): EstadoDeEnvio {
  if (!envio) return "enviando";
  if (envio.resultado === "no_disponible" || envio.resultado === "sin_vinculo") return envio.resultado;
  if (envio.resultado === "fallo") return "falla";
  return ahora - envio.en <= ENVIO_RECIENTE_MS ? "enviada" : "falla";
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

/** Repite algo hasta que salga o se acaben los intentos. `intentar` no debe lanzar. */
export async function insistir(
  intentar: () => Promise<boolean>,
  esperaMs: number,
  intentos: number,
): Promise<boolean> {
  for (let i = 0; i < intentos; i += 1) {
    await new Promise((listo) => setTimeout(listo, esperaMs));
    if (await intentar()) return true;
  }
  return false;
}

/** Dejar de compartir sin conexión: se insiste lo que el último punto puede seguir viéndose. */
export const REINTENTOS_DE_CORTE = { esperaMs: 20_000, intentos: 45 } as const;

/** `alias` es null cuando ningún otro vínculo activo recibe la ubicación. */
export const textoVinculoAnterior = (alias: string | null): string =>
  `Este vínculo es de la versión anterior y ya no funciona: tu ubicación no le llega a ${alias ?? "nadie"}. Toca «Dejar de compartir» y pídele a tu contacto un código nuevo.`;

export const TEXTO_CORTE_SIN_CONFIRMAR =
  "Tu teléfono ya no envía tu ubicación, pero no pudimos borrar tu último punto: puede seguir viéndose unos 15 minutos. Lo seguimos intentando mientras tengas la app abierta.";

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
