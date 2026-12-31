import { obtenerCategoria } from "./categorias";
import type { PosicionCompartida } from "./circulo-vinculos";
import { distanciaMetros } from "./geo";
import type { Coordenada, IdCategoria, Reporte } from "./tipos";

/**
 * Circulo de cuidado (ADR-101).
 *
 * La idea: alguien de tu familia comparte su ubicacion contigo. Cuando ocurre un
 * reporte cerca de DONDE ESTA ESA PERSONA — no donde estas tu — te llega un aviso,
 * y tienes su numero a un toque para llamarla.
 *
 * Es una funcionalidad exploratoria: vive en una rama aparte y no esta en el alcance
 * del MVP del 12 de agosto.
 *
 * La posicion llega cifrada desde el telefono del contacto (ADR-046). La inventada queda solo para los
 * contactos de demostracion y nunca manda notificaciones (ADR-156).
 */

/** Pasado este tiempo sin recibir posicion, se considera que no hay senal. */
export const FRESCURA_UBICACION_MS = 15 * 60 * 1000;

/** Los reportes mas viejos que esto ya no generan aviso. */
export const VENTANA_AVISO_MS = 30 * 60 * 1000;

/** Radio por defecto alrededor del contacto. */
export const RADIO_AVISO_POR_DEFECTO_M = 500;

export const RADIOS_DISPONIBLES_M = [200, 500, 1000, 2000] as const;

export interface ContactoCirculo {
  id: string;
  nombre: string;
  /** Se muestra tal cual y alimenta el enlace tel:. Nunca sale del dispositivo. */
  telefono: string;
  relacion: string;
  /** Alias del contacto en la red. No revela su identidad real. */
  alias: string;
  /** El contacto acepto compartir su ubicacion contigo. */
  compartiendo: boolean;
  coordenada: Coordenada | null;
  /** Ultima vez que llego su posicion. */
  actualizadoEn: number;
  radioAvisoM: number;
  /**
   * De donde sale su posicion (ADR-046):
   *  - "vinculo": llega cifrada por el canal real; vinculoId y clave abren los sobres.
   *  - "demo": contacto sembrado, se mueve con la simulacion (solo con datos de demo).
   *  - "manual" (o ausente, datos viejos): solo nombre y telefono; sin posicion hasta
   *    que la persona acepte un vinculo. Ya no se le inventa movimiento.
   */
  origen?: "vinculo" | "demo" | "manual";
  /** Solo con origen "vinculo". */
  vinculoId?: string;
  /** Clave AES base64url del vinculo. Vive solo en este dispositivo. */
  clave?: string;
  /** El contacto corto el compartir. Distinto de nunca haber compartido. */
  dejoDeCompartir?: boolean;
  /** Hasta cuando se puede aceptar la invitacion que se le envio (ADR-107). */
  invitacionExpiraEn?: number;
  /** Margen en metros del último punto que envió, tal como lo dio su teléfono (ADR-159). */
  precisionM?: number | null;
  /** Hasta cuando comparte, segun su ultimo sobre y en hora del servidor. null = hasta que lo detenga. */
  comparteHasta?: number | null;
}

/** Solo tiene ubicación quien la envía por un vínculo, o un contacto de demostración (ADR-046, ADR-156). */
export const puedeTenerUbicacion = (contacto: Pick<ContactoCirculo, "origen">): boolean =>
  contacto.origen === "vinculo" || contacto.origen === "demo";

/**
 * La versión anterior inventaba un punto al encender «Comparte su ubicación» en un contacto agregado a
 * mano, y lo dejaba guardado. Se quita el punto y el contacto se queda (ADR-156).
 */
export const sinPuntoInventado = (contacto: ContactoCirculo): ContactoCirculo =>
  puedeTenerUbicacion(contacto) || (!contacto.compartiendo && !contacto.coordenada)
    ? contacto
    : { ...contacto, compartiendo: false, coordenada: null, actualizadoEn: 0 };

export const TEXTO_SOLO_TELEFONO =
  "Solo guardaste su teléfono. Para ver dónde está, envíale un código.";

/** El plazo ya terminó y su punto se borró: queda a qué hora fue, para poder decirlo. */
const terminoSuPlazo = (c: ContactoCirculo): boolean =>
  c.compartiendo && c.coordenada === null && c.comparteHasta != null;

/**
 * Al terminar el plazo se borra el punto, igual que cuando la persona deja de compartir (ADR-173). Devuelve la
 * misma lista si no hay nada que borrar.
 */
export function borrarPuntosVencidos(
  contactos: readonly ContactoCirculo[],
  ahora: number | null,
): readonly ContactoCirculo[] {
  if (ahora === null) return contactos;
  const vencio = (c: ContactoCirculo) =>
    c.coordenada !== null && c.comparteHasta != null && ahora >= c.comparteHasta;
  return contactos.some(vencio)
    ? contactos.map((c) => (vencio(c) ? { ...c, coordenada: null, precisionM: null } : c))
    : contactos;
}

/**
 * Que cambia en un contacto vinculado despues de consultar su buzon. `posicion` es el
 * sobre ya descifrado, o null si no habia o no se pudo abrir. null = no cambia nada.
 */
export function aplicarLectura(
  contacto: ContactoCirculo,
  lectura: { revocado: boolean; posicion: PosicionCompartida | null },
  ahora: number | null,
): Partial<ContactoCirculo> | null {
  // Lo que dice el buzon sobre la revocacion manda sobre cualquier sobre (ADR-107).
  if (lectura.revocado) {
    return contacto.dejoDeCompartir
      ? null
      : { compartiendo: false, coordenada: null, dejoDeCompartir: true };
  }

  const { posicion } = lectura;
  // Sin saber la hora no se puede decir si el plazo sigue: no se guarda ningun punto.
  if (!posicion || ahora === null) return null;
  // El tiempo solo avanza: un sobre viejo re-publicado no puede retroceder la posicion. Una hora guardada
  // que todavia no llega no cuenta.
  if (contacto.actualizadoEn <= ahora && posicion.timestamp <= contacto.actualizadoEn) return null;
  // El plazo viaja cifrado dentro del sobre: si ya vencio, se guarda cuando termino y no el punto.
  const vencio = posicion.expiraEn !== null && ahora >= posicion.expiraEn;

  return {
    compartiendo: true,
    dejoDeCompartir: false,
    coordenada: vencio ? null : posicion.coordenada,
    precisionM: !vencio && Number.isFinite(posicion.precisionM) ? posicion.precisionM : null,
    actualizadoEn: posicion.timestamp,
    alias: posicion.alias || contacto.alias,
    comparteHasta: posicion.expiraEn,
  };
}

/**
 * Vinculo creado en la version anterior: el servidor nunca registro su invitacion, asi que no puede
 * recibir nada. Los de ahora guardan siempre hasta cuando se podia aceptar el codigo (ADR-107).
 */
export const esVinculoAnterior = (contacto: ContactoCirculo): boolean =>
  contacto.origen === "vinculo" && contacto.invitacionExpiraEn === undefined;

/**
 * ¿Alguien te comparte su ubicación, o puede empezar a hacerlo ahora? Una invitación vigente cuenta: el
 * código se envía por otra app, así que lo normal es que la acepten con esta oculta, y aceptarla otra
 * vez renueva un plazo vencido. Si nadie, no hay de quién avisar.
 */
export const hayQuienComparte = (contactos: readonly ContactoCirculo[], hora: number | null): boolean =>
  contactos.some((c) => {
    if (c.origen !== "vinculo" || c.dejoDeCompartir || esVinculoAnterior(c)) return false;
    // Sin saber la hora se consulta: la respuesta la trae.
    const ahora = hora ?? -Infinity;
    if (ahora < (c.invitacionExpiraEn ?? 0)) return true;
    // Sin `comparteHasta` guardado (contactos de antes de este campo) se sigue consultando.
    return c.compartiendo && (c.comparteHasta == null || ahora < c.comparteHasta);
  });

export const TEXTO_CONTACTO_ANTERIOR =
  "Este vínculo es de la versión anterior y ya no recibe su ubicación. Abre «Ajustes del contacto», toca «Quitar del círculo» y vuelve a vincularte con un código nuevo.";

/** "sin_hora": no se sabe la hora del servidor, asi que tampoco si su plazo sigue (ADR-173). */
export type EstadoContacto = "sin_compartir" | "plazo_terminado" | "sin_senal" | "sin_hora" | "en_linea";

export interface AvisoCercania {
  /** Clave estable contacto+reporte: evita avisar dos veces por lo mismo. */
  clave: string;
  contactoId: string;
  contactoNombre: string;
  contactoTelefono: string;
  reporteId: string;
  categoria: IdCategoria;
  distanciaM: number;
  /** Margen del punto de la persona: con uno amplio la distancia no se afirma. */
  precisionM?: number | null;
  zonaNombre: string;
  descripcion: string;
  creadoEn: number;
}

/** Cuándo deja de valer su última ubicación: al ponerse vieja o al terminar el plazo que eligió. */
export const ubicacionValeHasta = (contacto: ContactoCirculo): number =>
  Math.min(contacto.actualizadoEn + FRESCURA_UBICACION_MS + 1, contacto.comparteHasta ?? Infinity);

/**
 * La única regla de si una ubicación vale: la ficha, el Mapa y los avisos de cercanía preguntan aquí. `ahora` es
 * la hora del servidor; sin ella no se muestra ninguna.
 */
export function estadoDeContacto(contacto: ContactoCirculo, ahora: number | null): EstadoContacto {
  if (puedeTenerUbicacion(contacto) && terminoSuPlazo(contacto)) return "plazo_terminado";
  if (!puedeTenerUbicacion(contacto) || !contacto.compartiendo || !contacto.coordenada) {
    return "sin_compartir";
  }
  if (ahora === null) return "sin_hora";
  // Va antes que la señal: que se acabe el tiempo que eligió no es motivo para asustarse.
  if (contacto.comparteHasta != null && ahora >= contacto.comparteHasta) return "plazo_terminado";
  return ahora < ubicacionValeHasta(contacto) ? "en_linea" : "sin_senal";
}

/** ¿Se puede ir a donde está? Nunca a un punto viejo, ni al de un vínculo que ya no recibe, como si fuera de ahora. */
export const conUbicacionVigente = (contacto: ContactoCirculo, ahora: number | null): boolean =>
  estadoDeContacto(contacto, ahora) === "en_linea" && !esVinculoAnterior(contacto);

/**
 * Cuándo hay que volver a mirar: al dejar de valer la próxima de las que hoy se ven, o al terminar el plazo de una
 * sin señal, que ya no se ve pero sigue guardada. null si no hay ninguna.
 */
export function proximoVencimiento(contactos: readonly ContactoCirculo[], ahora: number | null): number | null {
  const horas = contactos.flatMap((c) => {
    const estado = estadoDeContacto(c, ahora);
    if (estado === "en_linea") return [ubicacionValeHasta(c)];
    return estado === "sin_senal" && c.comparteHasta != null ? [c.comparteHasta] : [];
  });
  return horas.length > 0 ? Math.min(...horas) : null;
}

/**
 * ¿Algún contacto dejó de estar en línea entre los dos momentos? Nada cambia en sus datos, así que
 * hay que avisar a las pantallas: si no, el mapa abierto seguiría mostrando el punto.
 */
export const perdioFrescura = (
  contactos: readonly ContactoCirculo[],
  antes: number | null,
  ahora: number | null,
): boolean =>
  contactos.some(
    (c) => estadoDeContacto(c, antes) === "en_linea" && estadoDeContacto(c, ahora) !== "en_linea",
  );

export const claveAviso = (contactoId: string, reporteId: string) => `${contactoId}:${reporteId}`;

/**
 * Reportes recientes que caen dentro del radio de algun contacto que este compartiendo.
 *
 * `yaAvisados` son las claves ya notificadas: la funcion no lleva estado, se lo pasa
 * quien la llama. Asi es pura y se puede testear sin simular el paso del tiempo.
 */
export function evaluarAvisos(
  contactos: readonly ContactoCirculo[],
  reportes: readonly Reporte[],
  ahora: number | null,
  yaAvisados: ReadonlySet<string>,
): AvisoCercania[] {
  const avisos: AvisoCercania[] = [];
  if (ahora === null) return avisos;

  for (const contacto of contactos) {
    if (estadoDeContacto(contacto, ahora) !== "en_linea") continue;
    const posicion = contacto.coordenada;
    if (!posicion) continue;

    for (const reporte of reportes) {
      if (reporte.creadoEn > ahora) continue;
      if (ahora - reporte.creadoEn > VENTANA_AVISO_MS) continue;

      const clave = claveAviso(contacto.id, reporte.id);
      if (yaAvisados.has(clave)) continue;

      const distancia = distanciaMetros(posicion, reporte.coordenada);
      if (distancia > contacto.radioAvisoM) continue;

      avisos.push({
        clave,
        contactoId: contacto.id,
        contactoNombre: contacto.nombre,
        contactoTelefono: contacto.telefono,
        reporteId: reporte.id,
        categoria: reporte.categoria,
        distanciaM: Math.round(distancia),
        precisionM: contacto.precisionM ?? null,
        zonaNombre: reporte.zonaNombre,
        descripcion: reporte.descripcion,
        creadoEn: reporte.creadoEn,
      });
    }
  }

  // Lo mas cercano primero: es lo que mas urge mirar.
  return avisos.sort((a, b) => a.distanciaM - b.distanciaM);
}

/** Los avisos que además suenan en el teléfono: nunca los que salen de una posición inventada (ADR-156). */
export const avisosParaElTelefono = (
  avisos: readonly AvisoCercania[],
  contactos: readonly ContactoCirculo[],
): AvisoCercania[] =>
  avisos.filter((a) => contactos.some((c) => c.id === a.contactoId && c.origen === "vinculo"));

/**
 * Los avisos de quien todavía tiene un punto guardado: al terminar su plazo, al dejar de compartir o al salir del
 * círculo se van, porque dicen a qué distancia estaba. Devuelve la misma lista si no sobra ninguno.
 */
export function avisosConPunto(
  avisos: readonly AvisoCercania[],
  contactos: readonly ContactoCirculo[],
): readonly AvisoCercania[] {
  const conPunto = new Set(contactos.filter((c) => c.coordenada !== null).map((c) => c.id));
  return avisos.every((a) => conPunto.has(a.contactoId)) ? avisos : avisos.filter((a) => conPunto.has(a.contactoId));
}

/** Primero las categorías urgentes; entre iguales, el más cercano a la persona y luego el más reciente. */
export const porUrgencia = (a: AvisoCercania, b: AvisoCercania): number =>
  Number(obtenerCategoria(b.categoria).urgente) - Number(obtenerCategoria(a.categoria).urgente) ||
  a.distanciaM - b.distanciaM ||
  b.creadoEn - a.creadoEn;

export interface AvisosDePersona {
  contactoId: string;
  /** El más urgente: el que se ve siempre. */
  principal: AvisoCercania;
  /** Los demás, del más urgente al menos. */
  resto: AvisoCercania[];
}

/**
 * Los avisos juntos por persona, para que muchos a la vez no tapen el círculo (ADR-148). No quita ni
 * retrasa ninguno. Va primero quien tiene el aviso más urgente.
 */
export function agruparAvisos(avisos: readonly AvisoCercania[]): AvisosDePersona[] {
  const grupos = new Map<string, AvisosDePersona>();
  for (const aviso of [...avisos].sort(porUrgencia)) {
    const grupo = grupos.get(aviso.contactoId);
    if (grupo) grupo.resto.push(aviso);
    else grupos.set(aviso.contactoId, { contactoId: aviso.contactoId, principal: aviso, resto: [] });
  }
  return [...grupos.values()];
}

/** Reporte mas cercano a un contacto, para mostrar su situacion aunque no haya aviso nuevo. */
export function reporteMasCercano(
  contacto: ContactoCirculo,
  reportes: readonly Reporte[],
  ahora: number,
): { reporte: Reporte; distanciaM: number } | null {
  const posicion = contacto.coordenada;
  if (!posicion) return null;

  let mejor: { reporte: Reporte; distanciaM: number } | null = null;

  for (const reporte of reportes) {
    if (reporte.creadoEn > ahora) continue;
    if (ahora - reporte.creadoEn > VENTANA_AVISO_MS) continue;

    const distanciaM = Math.round(distanciaMetros(posicion, reporte.coordenada));
    if (!mejor || distanciaM < mejor.distanciaM) mejor = { reporte, distanciaM };
  }

  return mejor;
}

export type ResultadoTelefono = { ok: true; numero: string } | { ok: false; mensaje: string };

/**
 * Revisa lo que escribió la persona antes de guardar un teléfono (V1-008). Acepta espacios,
 * guiones, puntos, paréntesis y un + al inicio (celulares y fijos, con o sin código de país);
 * rechaza letras y números demasiado cortos o largos, para que «Llamar» nunca marque otra cosa
 * que lo que se ve en la tarjeta.
 */
export function validarTelefono(texto: string): ResultadoTelefono {
  const limpio = texto.trim();
  if (!/^\+?[\d\s().-]+$/.test(limpio)) {
    return {
      ok: false,
      mensaje: "Escribe solo números. Puedes usar espacios, guiones y un + al inicio.",
    };
  }
  const numero = telefonoParaLlamar(limpio);
  const digitos = numero.replace(/\D/g, "").length;
  if (digitos < 6 || digitos > 15) {
    return { ok: false, mensaje: "Revisa el número: debe tener entre 6 y 15 dígitos." };
  }
  return { ok: true, numero };
}

/** Normaliza el telefono para el enlace tel:, conservando el + inicial. */
export function telefonoParaLlamar(telefono: string): string {
  const limpio = telefono.replace(/[^\d+]/g, "");
  return limpio.startsWith("+") ? limpio : limpio.replace(/\+/g, "");
}
