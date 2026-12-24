import type { ContactoCirculo } from "./circulo";
import { RADIO_AVISO_POR_DEFECTO_M } from "./circulo";
import { esClaveDeCirculo } from "./circulo-cifrado";
import { vigenciaDe, type OtorgamientoCirculo } from "./circulo-vinculos";
import type { Coordenada } from "./tipos";

/**
 * Persistencia del circulo en el dispositivo.
 *
 * Los telefonos de tus familiares son el dato mas sensible que maneja la app, asi que
 * no salen de aqui: no hay servidor al que enviarlos y no viajan en ningun reporte.
 */

const CLAVE_CONTACTOS = "vecino-seguro:circulo:v1";
const CLAVE_AVISADOS = "vecino-seguro:circulo-avisados:v1";
const CLAVE_OTORGADOS = "vecino-seguro:circulo-otorgados:v1";

/**
 * Cada cuenta tiene lo suyo (ADR-139): `dueno` es la dirección que se deriva de la cuenta de Google. Lo
 * guardado antes no lo llevaba, así que esas claves sin dueño no dicen de quién son.
 */
const deCuenta = (clave: string, dueno: string): string => `${clave}:${dueno}`;

/** El dueño cuando el login no está configurado: ahí no hay cuentas que distinguir. */
export const DUENO_SIN_LOGIN = "sin-login";

/**
 * Puntos base de los contactos sembrados. Estan junto a los reportes de demo para que
 * el aviso de cercania se dispare en la demostracion sin tener que esperar.
 */
export const BASES_DEMO: ReadonlyArray<{ id: string; base: Coordenada }> = [
  { id: "demo-mama", base: { lat: -11.9762, lng: -76.9941 } },
  { id: "demo-hermana", base: { lat: -12.2118, lng: -76.9382 } },
  { id: "demo-papa", base: { lat: -12.0431, lng: -76.9973 } },
];

export function contactosSembrados(ahora: number): ContactoCirculo[] {
  return [
    {
      id: "demo-mama",
      nombre: "Rosa (mamá)",
      telefono: "+51 987 654 321",
      relacion: "Madre",
      alias: "vecino-3311-7420",
      compartiendo: true,
      coordenada: BASES_DEMO[0]?.base ?? null,
      actualizadoEn: ahora,
      radioAvisoM: RADIO_AVISO_POR_DEFECTO_M,
      origen: "demo",
    },
    {
      id: "demo-hermana",
      nombre: "Karina (hermana)",
      telefono: "+51 954 118 002",
      relacion: "Hermana",
      alias: "vecino-6620-1835",
      compartiendo: true,
      coordenada: BASES_DEMO[1]?.base ?? null,
      actualizadoEn: ahora,
      radioAvisoM: 1000,
      origen: "demo",
    },
    {
      id: "demo-papa",
      nombre: "Luis (papá)",
      telefono: "+51 999 300 145",
      relacion: "Padre",
      alias: "vecino-1284-0956",
      // Sirve para mostrar el estado: compartir es del contacto, no tuyo.
      compartiendo: false,
      coordenada: null,
      actualizadoEn: 0,
      radioAvisoM: RADIO_AVISO_POR_DEFECTO_M,
      origen: "demo",
    },
  ];
}

function esContacto(valor: unknown): valor is ContactoCirculo {
  if (typeof valor !== "object" || valor === null) return false;
  const v = valor as Record<string, unknown>;
  return (
    typeof v.id === "string" && typeof v.nombre === "string" && typeof v.telefono === "string"
  );
}

function leerContactos(bruto: string | null): ContactoCirculo[] | null {
  if (!bruto) return null;
  try {
    const parseado: unknown = JSON.parse(bruto);
    return Array.isArray(parseado) ? parseado.filter(esContacto) : null;
  } catch {
    return null;
  }
}

/**
 * Los contactos guardados sin cuenta pasan a la primera que entra: son nombres y teléfonos que alguien
 * escribió aquí y no hay otra copia. No sale ninguna ubicación por ellos; con los permisos no se hace.
 */
export function heredarContactosSinCuenta(dueno: string): void {
  if (typeof window === "undefined") return;
  try {
    for (const clave of [CLAVE_CONTACTOS, CLAVE_AVISADOS]) {
      const previo = window.localStorage.getItem(clave);
      if (previo === null || window.localStorage.getItem(deCuenta(clave, dueno)) !== null) continue;
      window.localStorage.setItem(deCuenta(clave, dueno), previo);
      window.localStorage.removeItem(clave);
    }
  } catch {
    // Sin espacio para la copia, lo de antes se queda donde estaba.
  }
}

export function cargarContactos(dueno: string): ContactoCirculo[] | null {
  if (typeof window === "undefined") return null;
  try {
    return leerContactos(window.localStorage.getItem(deCuenta(CLAVE_CONTACTOS, dueno)));
  } catch {
    return null;
  }
}

/** false si no se pudieron guardar (modo privado, sin espacio): que falten no dice que se borraran. */
let contactosAlDia = true;

/**
 * ¿Otra ventana vació el Círculo o borró los datos del teléfono? Se mira antes de guardar lo que esta
 * tiene en memoria: si no, devolvería nombres y teléfonos que la persona ya borró.
 */
export const contactosBorrados = (dueno: string): boolean =>
  contactosAlDia && (cargarContactos(dueno) ?? []).length === 0;

/**
 * Avisa cuando otra ventana se queda sin contactos. Al volver con «atrás» la página pudo perderse ese
 * aviso, así que ahí se mira lo guardado.
 */
export function alBorrarContactosEnOtraVentana(dueno: string, avisar: () => void): () => void {
  const oir = (e: StorageEvent) => {
    if (!contactosAlDia || (e.key !== null && e.key !== deCuenta(CLAVE_CONTACTOS, dueno))) return;
    // Lo que trajo el aviso, no lo guardado: la otra pudo vaciar y agregar a alguien enseguida.
    if ((leerContactos(e.newValue) ?? []).length === 0) avisar();
  };
  const alVolver = () => {
    if (contactosBorrados(dueno)) avisar();
  };
  window.addEventListener("storage", oir);
  window.addEventListener("pageshow", alVolver);
  return () => {
    window.removeEventListener("storage", oir);
    window.removeEventListener("pageshow", alVolver);
  };
}

export function guardarContactos(dueno: string, contactos: readonly ContactoCirculo[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(deCuenta(CLAVE_CONTACTOS, dueno), JSON.stringify(contactos));
    contactosAlDia = true;
  } catch {
    contactosAlDia = false;
    console.warn("[vecino-seguro] no se pudo guardar el círculo");
  }
}

export function cargarAvisados(dueno: string): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const bruto = window.localStorage.getItem(deCuenta(CLAVE_AVISADOS, dueno));
    if (!bruto) return new Set();
    const parseado: unknown = JSON.parse(bruto);
    return new Set(Array.isArray(parseado) ? parseado.filter((x) => typeof x === "string") : []);
  } catch {
    return new Set();
  }
}

export function guardarAvisados(dueno: string, claves: ReadonlySet<string>): void {
  if (typeof window === "undefined") return;
  try {
    // Se conservan solo las ultimas: la lista no tiene por que crecer sin limite.
    window.localStorage.setItem(
      deCuenta(CLAVE_AVISADOS, dueno),
      JSON.stringify([...claves].slice(-200)),
    );
  } catch {
    // sin almacenamiento: los avisos podrian repetirse tras recargar
  }
}

/** Solo lo de esa cuenta: en un teléfono prestado, lo de las demás se queda. */
export function limpiarCirculo(dueno: string): void {
  if (typeof window === "undefined") return;
  try {
    for (const clave of [CLAVE_CONTACTOS, CLAVE_AVISADOS, CLAVE_OTORGADOS]) {
      window.localStorage.removeItem(deCuenta(clave, dueno));
    }
  } catch {
    // nada que limpiar
  }
}

/* --- Otorgamientos: con quien compartes TU ubicacion (ADR-046) ----------------------- */

function esOtorgamiento(valor: unknown): valor is OtorgamientoCirculo {
  if (typeof valor !== "object" || valor === null) return false;
  const v = valor as Record<string, unknown>;
  return (
    typeof v.vinculoId === "string" &&
    typeof v.clave === "string" &&
    // Con otra clave nunca salio nada: no se puede seguir diciendo que se comparte.
    esClaveDeCirculo(v.clave) &&
    typeof v.otorgadoEn === "number" &&
    (v.expiraEn === null || typeof v.expiraEn === "number") &&
    (v.revocadoEn === null || typeof v.revocadoEn === "number")
  );
}

const leerOtorgamientos = (clave: string): OtorgamientoCirculo[] => {
  if (typeof window === "undefined") return [];
  try {
    const bruto = window.localStorage.getItem(clave);
    if (!bruto) return [];
    const parseado: unknown = JSON.parse(bruto);
    return Array.isArray(parseado) ? parseado.filter(esOtorgamiento) : [];
  } catch {
    return [];
  }
};

export const cargarOtorgamientos = (dueno: string): OtorgamientoCirculo[] =>
  leerOtorgamientos(deCuenta(CLAVE_OTORGADOS, dueno));

/**
 * ¿Quedan permisos vigentes de cuando se guardaban sin cuenta? No se sabe quién los aceptó, así que no
 * se envía nada con ellos: se pide aceptar otra vez.
 */
export const hayPermisosSinCuenta = (ahora: number): boolean =>
  leerOtorgamientos(CLAVE_OTORGADOS).some((o) => vigenciaDe(o, ahora) === "activo");

/** Los quita la persona, cuando ya leyó el aviso. */
export function olvidarPermisosSinCuenta(): void {
  try {
    window.localStorage.removeItem(CLAVE_OTORGADOS);
  } catch {
    // nada que limpiar
  }
}

/** false si no se pudo guardar (modo privado, sin espacio): lo guardado ya no dice que vale ahora. */
let loGuardadoVale = true;

/**
 * ¿Otra pestaña cortó este permiso, o vació el Círculo? Cada pestaña tiene su copia en memoria, así que
 * antes de enviar manda lo guardado. Que falte cuenta como cortado; sin almacenamiento no se sabe, y no
 * se calla a quien comparte.
 */
export function cortadoEnOtraPestana(dueno: string, vinculoId: string): boolean {
  return (
    loGuardadoVale &&
    !cargarOtorgamientos(dueno).some((o) => o.vinculoId === vinculoId && o.revocadoEn === null)
  );
}

/**
 * Avisa cuando otra pestaña cambia los permisos; el navegador no avisa a la que los escribió. Si esta no
 * pudo guardar los suyos se calla: leer lo guardado los borraría. También al volver con «atrás», porque
 * ese aviso pudo perderse.
 */
export function alCambiarEnOtraPestana(dueno: string, avisar: () => void): () => void {
  const oir = (e: StorageEvent) => {
    if (loGuardadoVale && (e.key === null || e.key === deCuenta(CLAVE_OTORGADOS, dueno))) avisar();
  };
  const alVolver = () => {
    if (loGuardadoVale) avisar();
  };
  window.addEventListener("storage", oir);
  window.addEventListener("pageshow", alVolver);
  return () => {
    window.removeEventListener("storage", oir);
    window.removeEventListener("pageshow", alVolver);
  };
}

export function guardarOtorgamientos(
  dueno: string,
  otorgamientos: readonly OtorgamientoCirculo[],
  ahora: number = Date.now(),
): void {
  if (typeof window === "undefined") return;
  try {
    // Los revocados y expirados viejos no hacen falta para siempre: se conservan pocos.
    // Los vigentes van primero: si uno se cayera de la lista, dejaria de enviarse.
    const vigentes = otorgamientos.filter((o) => vigenciaDe(o, ahora) === "activo");
    const terminados = otorgamientos.filter((o) => vigenciaDe(o, ahora) !== "activo");
    window.localStorage.setItem(
      deCuenta(CLAVE_OTORGADOS, dueno),
      JSON.stringify([...vigentes, ...terminados].slice(0, 30)),
    );
    loGuardadoVale = true;
  } catch {
    loGuardadoVale = false;
    console.warn("[vecino-seguro] no se pudieron guardar los otorgamientos del círculo");
  }
}
