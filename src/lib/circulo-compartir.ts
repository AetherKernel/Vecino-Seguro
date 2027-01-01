import type { Plataforma } from "./instalacion";
import type { MotivoVinculoInutil } from "./api/contrato";
import { estadoDeContacto, type ContactoCirculo } from "./circulo";
import { DURACIONES_COMPARTIR, vigenciaDe, type OtorgamientoCirculo } from "./circulo-vinculos";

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
  "compartiendo" | "esperando_permiso" | "buscando" | "bloqueada" | "no_disponible";

/** Cuánto puede fallar el GPS sin dar otra lectura antes de dejar de enviar el último punto. */
export const GRACIA_SIN_GPS_MS = 60_000;

/**
 * ¿El punto que tiene el teléfono todavía dice dónde está? Que sea viejo no basta para dudar: el GPS
 * puede callar mientras la persona está quieta. Se duda cuando falla: enseguida si se quitó el permiso
 * (`sinLecturaDesde` es 0) y al minuto si solo da errores, porque uno suelto se recupera solo.
 */
export const puntoVigente = (
  ubicacion: { coordenada: unknown; sinLecturaDesde: number | null },
  ahora: number,
): boolean =>
  ubicacion.coordenada !== null &&
  (ubicacion.sinLecturaDesde === null || ahora - ubicacion.sinLecturaDesde < GRACIA_SIN_GPS_MS);

/**
 * `hayPosicion` es `puntoVigente`: tener guardado el último punto no alcanza. `sinEnviarDesde` es desde
 * cuándo se espera una lectura nueva: al minuto ya no se puede decir que se está enviando.
 */
export function estadoDeCompartir(
  estado: EstadoDeLaUbicacion,
  hayPosicion: boolean,
  sinEnviarDesde: number | null,
  ahora: number,
  /** El permiso ya está dado: si todavía no hay punto, no hay que volver a pedirlo. */
  permitida = false,
): EstadoDeCompartir {
  if (hayPosicion) {
    return sinEnviarDesde !== null && ahora - sinEnviarDesde >= GRACIA_SIN_GPS_MS
      ? "no_disponible"
      : "compartiendo";
  }
  switch (estado) {
    case "denegada":
      return "bloqueada";
    case "no_soportada":
    case "error":
      return "no_disponible";
    default:
      return permitida ? "buscando" : "esperando_permiso";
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
  ahora: number | null,
): OtorgamientoCirculo[] {
  if (!hayPosicion || ahora === null) return [];
  return otorgamientos.filter(
    (o) => vigenciaDe(o, ahora) === "activo" && o.inservible === undefined && !enviados.has(claveDePrimerEnvio(o)),
  );
}

/**
 * Cómo terminó el último envío a una persona. «no_disponible»: no hay canal detrás de /api.
 * «sin_vinculo»: el canal no conoce ese vínculo, que es de la versión anterior.
 */
export interface EnvioAlCirculo {
  resultado: "ok" | "no_disponible" | "sin_vinculo" | "fallo";
  /** Cuándo se intentó, en hora del servidor. */
  en: number;
}

/** Más de cuatro latidos sin un envío bueno: ya no se puede decir que se comparte. */
export const ENVIO_RECIENTE_MS = 90_000;

export type EstadoDeEnvio = "enviando" | "enviada" | "no_disponible" | "sin_vinculo" | "falla";

/**
 * Lo que se le puede decir a quien comparte, persona por persona. «Enviada» exige que el canal haya
 * recibido una posición hace poco: ni aceptar, ni tener GPS, ni un envío viejo alcanzan.
 */
export function estadoDeEnvio(
  envio: EnvioAlCirculo | undefined,
  otorgadoEn: number,
  ahora: number | null,
): EstadoDeEnvio {
  // Lo que se envió con un permiso anterior al mismo vínculo no dice nada de este.
  if (!envio || envio.en < otorgadoEn) return "enviando";
  if (envio.resultado === "no_disponible" || envio.resultado === "sin_vinculo") return envio.resultado;
  if (envio.resultado === "fallo") return "falla";
  // Sin saber la hora no se sabe si fue hace poco: el próximo envío lo dirá.
  if (ahora === null) return "enviando";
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

/**
 * Al dejar de enviar a propósito se olvidan los envíos buenos: si no, al retomar se leería como una
 * falla de conexión lo que solo es viejo. Los demás resultados siguen diciendo algo.
 */
export const sinEnviosBuenos = (
  previos: Record<string, EnvioAlCirculo>,
): Record<string, EnvioAlCirculo> =>
  Object.values(previos).some((e) => e.resultado === "ok")
    ? Object.fromEntries(Object.entries(previos).filter(([, e]) => e.resultado !== "ok"))
    : previos;

/**
 * El servidor no conoce el vínculo. Desde aquí no se sabe si es de la versión anterior o si lo olvidó
 * tras 30 días sin envíos, así que no se afirma la causa. `alias` es null cuando ningún otro vínculo
 * activo recibe la ubicación.
 */
export const textoVinculoInservible = (alias: string | null): string =>
  `Este vínculo ya no funciona: puede ser de la versión anterior o haber pasado mucho tiempo sin uso. Tu ubicación no le llega a ${alias ?? "nadie"}. Toca «Dejar de compartir» y pídele a tu contacto un código nuevo.`;

const INSERVIBLE: Record<MotivoVinculoInutil, (alias: string) => string> = {
  invitacion_vencida: (alias) =>
    `El código de ${alias} venció sin usarse, así que tu ubicación no le llega.`,
  revocado: (alias) => `Este código de ${alias} se dio de baja: por él ya no le llega tu ubicación.`,
  token_invalido: (alias) =>
    `Este código de ${alias} ya lo está usando otro teléfono: por él no le llega tu ubicación.`,
};

/** Qué pasó con un código que ya no sirve y qué hacer (V2-140). */
export const textoCodigoInservible = (motivo: MotivoVinculoInutil, alias: string): string =>
  `${INSERVIBLE[motivo](alias)} Si ya te mandó otro, ábrelo y acéptalo; si no, pídeselo.`;

/** Aceptar pone la hora de inicio, y esa hora la da el servidor (ADR-173). */
export const TEXTO_SIN_CONEXION_PARA_CODIGO =
  "Para usar un código hace falta conexión. Revísala y vuelve a intentarlo.";

/** Por qué no se pudo crear un código: solo se nombra la conexión cuando no hubo respuesta. */
export const TEXTO_CODIGO_NO_CREADO = {
  sin_red: "No pudimos crear el código. Revisa tu conexión e intenta de nuevo.",
  fallo: "No pudimos crear el código. No es tu conexión: intenta de nuevo en un momento.",
  /** Solo si no hay con qué entrar desde ahí: si no, va el botón de Google con su motivo. */
  sin_sesion: "No pudimos crear el código porque tu sesión se cerró. Entra otra vez con tu cuenta.",
} as const;

export const TEXTO_CODIGO_NO_COINCIDE =
  "Este código no coincide con uno que ya aceptaste, así que no lo usamos: el que tenías queda como estaba. Si esperabas un código nuevo, pídele a tu contacto que genere otro.";

export const textoMismoNombre = (alias: string): string =>
  `Ya compartes tu ubicación con alguien que se llama ${alias}. Los nombres se pueden repetir: si no esperabas otro código, toca «Ahora no».`;

const horaYMinuto = new Intl.DateTimeFormat("es-PE", { hour: "2-digit", minute: "2-digit", hour12: false });

/** Lo que lee quien acaba de aceptar. Solo cuando su primer punto ya salió (`estadoDeEnvio` es «enviada»). */
export function textoYaCompartes(
  o: Pick<OtorgamientoCirculo, "aliasObservador" | "otorgadoEn" | "expiraEn">,
): string {
  const ms = o.expiraEn === null ? null : o.expiraEn - o.otorgadoEn;
  const duracion = DURACIONES_COMPARTIR.find((d) => d.ms === ms)?.etiqueta;
  const plazo =
    o.expiraEn === null
      ? "hasta que lo detengas"
      : `${duracion ? `por ${duracion}, ` : ""}hasta las ${horaYMinuto.format(o.expiraEn)}`;
  return `Ya compartes tu ubicación con ${o.aliasObservador} ${plazo}. Deja la app abierta: si la cierras, deja de enviarse.`;
}

/** Cuándo se aceptó, para distinguir dos renglones con el mismo nombre (V2-147). */
export function textoAceptado(otorgadoEn: number, ahora: number): string {
  const momento = new Date(otorgadoEn);
  const hora = horaYMinuto.format(momento);
  if (momento.toDateString() === new Date(ahora).toDateString()) return `hoy a las ${hora}`;
  const dia = new Intl.DateTimeFormat("es-PE", { day: "numeric", month: "short" }).format(momento);
  return `el ${dia} a las ${hora}`;
}

/** En la ficha de un familiar: dice que fue su decisión y a qué hora, para no confundirlo con una falla. */
export const textoPlazoTerminado = (terminoEn: number, ahora: number): string =>
  `Dejó de compartir ${textoAceptado(terminoEn, ahora)}: terminó el tiempo que eligió`;

/** Cuánto se le recuerda a quien compartía, y a quien miraba en el Mapa, que el tiempo terminó. */
export const FIN_RECIENTE_MS = 60 * 60_000;

/** Un plazo de una persona, sin su nombre ni nada de dónde estuvo: sirve para recordar que su frase se cerró. */
export const clavePlazo = (contactoId: string, terminoEn: number): string => `${terminoEn}:${contactoId}`;

/** Una frase del Mapa: de quién es y qué plazos deja cerrados quien la cierra. */
export interface PlazoEnElMapa {
  nombre: string;
  claves: string[];
}

/**
 * De quiénes acaba de terminar el plazo, para decir en el Mapa por qué ya no está su punto (VS-69).
 * Sin lugar ni hora, sin quien se sigue viendo con el mismo nombre y sin las frases ya cerradas (VS-74).
 */
export function plazosRecienTerminados(
  contactos: readonly ContactoCirculo[],
  ahora: number | null,
  cerrados: ReadonlySet<string> = new Set(),
): PlazoEnElMapa[] {
  if (ahora === null) return [];
  const aLaVista = new Set(contactos.filter((c) => estadoDeContacto(c, ahora) === "en_linea").map((c) => c.nombre));
  const porNombre = new Map<string, string[]>();
  for (const c of contactos) {
    const fin = c.comparteHasta;
    if (estadoDeContacto(c, ahora) !== "plazo_terminado" || fin == null || aLaVista.has(c.nombre)) continue;
    if (ahora < fin || ahora - fin >= FIN_RECIENTE_MS) continue;
    const clave = clavePlazo(c.id, fin);
    if (!cerrados.has(clave)) porNombre.set(c.nombre, [...(porNombre.get(c.nombre) ?? []), clave]);
  }
  return [...porNombre].map(([nombre, claves]) => ({ nombre, claves }));
}

export const textoPlazoEnElMapa = (nombre: string): string =>
  `${nombre} dejó de compartir: terminó el tiempo que eligió.`;

export const textoTiempoTerminado = (o: Pick<OtorgamientoCirculo, "aliasObservador" | "expiraEn">): string =>
  `Terminó el tiempo que elegiste${o.expiraEn === null ? "" : `, a las ${horaYMinuto.format(o.expiraEn)}`}: ya no compartes tu ubicación con ${o.aliasObservador}.`;

/** Con quién se acaba de terminar el tiempo. Sin quien ya recibe la ubicación por otro permiso. */
export function terminadosHacePoco(
  otorgamientos: readonly OtorgamientoCirculo[],
  ahora: number | null,
): OtorgamientoCirculo[] {
  if (ahora === null) return [];
  const activos = otorgamientos.filter((o) => vigenciaDe(o, ahora) === "activo" && o.inservible === undefined);
  return otorgamientos.filter(
    (o) =>
      vigenciaDe(o, ahora) === "expirado" &&
      o.inservible === undefined &&
      ahora - (o.expiraEn ?? 0) < FIN_RECIENTE_MS &&
      !activos.some((a) => a.aliasObservador === o.aliasObservador),
  );
}

/** Permisos guardados sin cuenta (ADR-139): no se sabe quién los aceptó. */
export const TEXTO_PERMISOS_SIN_CUENTA =
  "En este teléfono hay permisos del Círculo de una versión anterior y no sabemos de qué cuenta son, así que con ellos ya no se envía tu ubicación. Para compartirla, pide un código nuevo y acéptalo con tu cuenta.";

/** Lo mismo en Inicio, con enlace al Círculo: quien no abre esa pestaña creería que sigue compartiendo. */
export const TEXTO_PERMISOS_SIN_CUENTA_CORTO =
  "Los permisos del Círculo de una versión anterior ya no envían tu ubicación. Si la compartías con tu familia, tienes que aceptar un código nuevo.";

/** Contactos guardados sin cuenta (ADR-139). Sin nombres ni teléfonos: pueden ser de otra persona. */
export const TEXTO_CONTACTOS_SIN_CUENTA =
  "En este teléfono hay contactos guardados de antes. ¿Son tuyos?";

/** Lo mismo en Inicio. No promete que volverán los avisos: los vínculos viejos piden un código nuevo. */
export const TEXTO_CONTACTOS_SIN_CUENTA_CORTO =
  "En este teléfono hay contactos guardados de antes. Dinos en tu Círculo si son tuyos.";

export const TEXTO_CONTACTOS_UNIDOS = "Listo: ya están en tu círculo.";

export const TEXTO_CONTACTOS_AJENOS =
  "No los agregamos. Quedan guardados en este teléfono para cuando entre su dueño.";

export const TEXTO_CONTACTOS_SIN_ESPACIO =
  "No pudimos pasarlos a tu cuenta porque a este teléfono casi no le queda espacio. Siguen guardados: libera un poco y vuelve a intentarlo.";

/**
 * Lo que lee quien va a compartir, después del alias de la otra persona y antes de aceptar. Los
 * avisos se redondean a ~110 m; el Círculo no. Los 15 minutos son `FRESCURA_UBICACION_MS`: quien ya
 * recibió un punto lo conserva ese rato, sin pasar del plazo elegido. «Dejar de compartir» sí lo borra.
 */
export const TEXTO_UBICACION_EXACTA =
  "verá tu ubicación sin redondear, tan precisa como la dé tu teléfono, mientras tengas la app abierta. Si cambias de app, puede seguir viéndose un rato; si la cierras o bloqueas el teléfono, tu último punto puede seguir viéndose unos 15 minutos más. Cuando se acaba el tiempo que elijas, deja de verse.";

/** El mensaje con el que quien quiere ser visto pide el código; detrás va la dirección de la app. */
export const TEXTO_PEDIR_CODIGO =
  "Quiero que puedas ver dónde estoy. En Vecino Seguro entra a Círculo, toca «Quiero ver a alguien» y envíame el " +
  "enlace que te salga. Te pedirá entrar con Google. Aquí está la app:";

/**
 * Lo que se pregunta antes de cortar. Que la otra persona se entera se afirma solo si la ubicación le
 * llegó hace poco; si el servidor no conoce el vínculo, no se entera; en lo demás no se sabe.
 */
export function preguntaDeCorte(alias: string, envio: EstadoDeEnvio): string {
  const pregunta = `¿Dejar de compartir tu ubicación con ${alias}?`;
  if (envio === "enviada") return `${pregunta} Esa persona verá que dejaste de compartir.`;
  if (envio === "sin_vinculo") return pregunta;
  return `${pregunta} Si ya le llegaba, verá que dejaste de compartir.`;
}

/**
 * Cómo volver a permitir la ubicación cuando ya se bloqueó. La app instalada no tiene barra de direcciones,
 * así que en el celular se va por los ajustes: los de Chrome en Android y los del teléfono en iPhone.
 */
export function pasosParaActivarUbicacion(plataforma: Plataforma): string {
  if (plataforma === "android") {
    return "En Chrome, toca ⋮ → Configuración → Configuración de sitios → Ubicación y permite este sitio.";
  }
  if (plataforma === "ios") {
    return "Abre Ajustes → Privacidad y seguridad → Localización y revisa que esté encendida y permitida para Safari.";
  }
  return "Toca el candado o el ícono junto a la dirección y pon «Ubicación» en «Permitir».";
}
