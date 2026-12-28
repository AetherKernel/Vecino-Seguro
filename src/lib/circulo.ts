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
 * contactos de demostracion y nunca manda notificaciones.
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
  /** El contacto corto el compartir (tumba recibida). Distinto de nunca haber compartido. */
  dejoDeCompartir?: boolean;
}

export type EstadoContacto = "sin_compartir" | "sin_senal" | "en_linea";

/** Solo tiene ubicación quien la envía por un vínculo, o un contacto de demostración (ADR-046). */
export const puedeTenerUbicacion = (contacto: Pick<ContactoCirculo, "origen">): boolean =>
  contacto.origen === "vinculo" || contacto.origen === "demo";

/**
 * Antes se inventaba un punto al encender «Comparte su ubicación» en un contacto agregado a mano, y
 * quedaba guardado. Se quita el punto y el contacto se queda (ADR-046).
 */
export const sinPuntoInventado = (contacto: ContactoCirculo): ContactoCirculo =>
  puedeTenerUbicacion(contacto) || (!contacto.compartiendo && !contacto.coordenada)
    ? contacto
    : { ...contacto, compartiendo: false, coordenada: null, actualizadoEn: 0 };

export const TEXTO_SOLO_TELEFONO = "Solo guardaste su teléfono. La app no sabe dónde está.";

export interface AvisoCercania {
  /** Clave estable contacto+reporte: evita avisar dos veces por lo mismo. */
  clave: string;
  contactoId: string;
  contactoNombre: string;
  contactoTelefono: string;
  reporteId: string;
  categoria: IdCategoria;
  distanciaM: number;
  zonaNombre: string;
  descripcion: string;
  creadoEn: number;
}

export function estadoDeContacto(contacto: ContactoCirculo, ahora: number): EstadoContacto {
  if (!puedeTenerUbicacion(contacto) || !contacto.compartiendo || !contacto.coordenada) {
    return "sin_compartir";
  }
  if (ahora - contacto.actualizadoEn > FRESCURA_UBICACION_MS) return "sin_senal";
  return "en_linea";
}

/**
 * ¿Algún contacto dejó de estar en línea entre los dos momentos? Nada cambia en sus datos, así que
 * hay que avisar a las pantallas: si no, el mapa abierto seguiría mostrando el punto.
 */
export const perdioFrescura = (
  contactos: readonly ContactoCirculo[],
  antes: number,
  ahora: number,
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
  ahora: number,
  yaAvisados: ReadonlySet<string>,
): AvisoCercania[] {
  const avisos: AvisoCercania[] = [];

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
        zonaNombre: reporte.zonaNombre,
        descripcion: reporte.descripcion,
        creadoEn: reporte.creadoEn,
      });
    }
  }

  // Lo mas cercano primero: es lo que mas urge mirar.
  return avisos.sort((a, b) => a.distanciaM - b.distanciaM);
}

/** Los avisos que además suenan en el teléfono: nunca los que salen de una posición inventada. */
export const avisosParaElTelefono = (
  avisos: readonly AvisoCercania[],
  contactos: readonly ContactoCirculo[],
): AvisoCercania[] =>
  avisos.filter((a) => contactos.some((c) => c.id === a.contactoId && c.origen === "vinculo"));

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
