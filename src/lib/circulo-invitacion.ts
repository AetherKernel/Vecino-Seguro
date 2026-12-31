import {
  RADIO_AVISO_POR_DEFECTO_M,
  estadoDeContacto,
  esVinculoAnterior,
  puedeTenerUbicacion,
  type ContactoCirculo,
} from "./circulo";
import type { ResultadoCanal } from "./circulo-transporte";
import type { InvitacionCirculo } from "./circulo-vinculos";

/**
 * Qué se ofrece sobre el código de un contacto (ADR-158). "primero": solo está su teléfono. "ver": el
 * código sigue vigente y nadie lo aceptó. "otro": el anterior ya no sirve. null: está compartiendo o
 * puede estar haciéndolo, y un código nuevo lo cortaría.
 */
export type AccionDeCodigo = "primero" | "ver" | "otro" | null;

export function accionDeCodigo(contacto: ContactoCirculo, ahora: number | null): AccionDeCodigo {
  if (!puedeTenerUbicacion(contacto)) return "primero";
  if (contacto.origen !== "vinculo" || esVinculoAnterior(contacto)) return null;
  if (contacto.dejoDeCompartir) return "otro";
  if (contacto.actualizadoEn === 0) {
    if (ahora === null) return null;
    const vigente = ahora < (contacto.invitacionExpiraEn ?? 0);
    return vigente && contacto.vinculoId && contacto.clave ? "ver" : "otro";
  }
  // Se acabó el tiempo que eligió: su último punto ya se borró.
  return estadoDeContacto(contacto, ahora) === "plazo_terminado" ? "otro" : null;
}

/** La misma invitación que se generó, para volver a enseñarla sin crear otra. */
export function invitacionPendiente(
  contacto: ContactoCirculo,
  alias: string,
  ahora: number | null,
): InvitacionCirculo | null {
  const { vinculoId, clave, invitacionExpiraEn } = contacto;
  if (accionDeCodigo(contacto, ahora) !== "ver") return null;
  if (!vinculoId || !clave || invitacionExpiraEn === undefined) return null;
  return { v: 2, id: vinculoId, k: clave, alias, expiraEn: invitacionExpiraEn };
}

export interface DatosDeInvitado {
  nombre: string;
  telefono: string;
  relacion: string;
  radioAvisoM: number;
  /** El contacto que ya está en el círculo y recibe este código: no se crea otro. */
  reemplazaId?: string;
}

/**
 * Registra el código en el canal y, solo si quedó registrado, deja el contacto esperando. El vínculo
 * anterior se da de baja después: si el servidor falla, el contacto queda como estaba.
 */
export async function registrarCodigoNuevo(pasos: {
  datos: DatosDeInvitado;
  invitacion: InvitacionCirculo;
  contactos: () => readonly ContactoCirculo[];
  ahora: () => number | null;
  registrar: () => Promise<ResultadoCanal | "sin_red" | "sin_sesion">;
  /** Mientras respondía el canal pudo entrar otra cuenta: el contacto no es suyo. */
  sigueLaCuenta: () => boolean;
  guardar: (contactos: ContactoCirculo[]) => void;
  darDeBaja: (vinculoId: string, clave: string) => void;
}): Promise<"ok" | "no_disponible" | "fallo" | "sin_red" | "sin_sesion"> {
  const { datos, invitacion } = pasos;
  const buscarAnterior = () => pasos.contactos().find((c) => c.id === datos.reemplazaId);
  /** Ya está compartiendo: ni se corta ni se le crea un contacto repetido. */
  const noAdmite = () => {
    const anterior = buscarAnterior();
    if (!anterior) return false;
    const accion = accionDeCodigo(anterior, pasos.ahora());
    return accion !== "primero" && accion !== "otro";
  };

  if (noAdmite()) return "fallo";
  const canal = await pasos.registrar();
  if (canal === "sin_red" || canal === "sin_sesion") return canal;
  if (canal !== "ok" && canal !== "no_disponible") return "fallo";
  if (!pasos.sigueLaCuenta() || noAdmite()) return "fallo";
  const anterior = buscarAnterior();
  // Sin canal el código nuevo no serviría: no se cambia un vínculo que ya existe por él.
  if (canal === "no_disponible" && anterior?.vinculoId) return "fallo";

  const contacto: ContactoCirculo = {
    id: anterior?.id ?? `v-${invitacion.id}`,
    nombre: datos.nombre.trim() || "Sin nombre",
    telefono: datos.telefono.trim(),
    relacion: datos.relacion.trim() || anterior?.relacion || "Contacto",
    alias: "esperando aceptación",
    compartiendo: false,
    coordenada: null,
    actualizadoEn: 0,
    radioAvisoM: datos.radioAvisoM || anterior?.radioAvisoM || RADIO_AVISO_POR_DEFECTO_M,
    origen: "vinculo",
    vinculoId: invitacion.id,
    clave: invitacion.k,
    invitacionExpiraEn: invitacion.expiraEn,
  };
  const lista = pasos.contactos();
  pasos.guardar(
    anterior ? lista.map((c) => (c.id === anterior.id ? contacto : c)) : [...lista, contacto],
  );
  if (anterior?.vinculoId && anterior.clave) pasos.darDeBaja(anterior.vinculoId, anterior.clave);
  return canal;
}

/**
 * Aplica lo leído de cada buzón. Va por vínculo y no por contacto: una lectura del vínculo anterior que
 * llega tarde no pinta su punto en el contacto que ya tiene un código nuevo.
 */
export const aplicarCambiosDeVinculos = (
  contactos: readonly ContactoCirculo[],
  cambios: ReadonlyMap<string, Partial<ContactoCirculo>>,
): ContactoCirculo[] =>
  contactos.map((c) =>
    c.vinculoId && cambios.has(c.vinculoId) ? { ...c, ...cambios.get(c.vinculoId) } : c,
  );
