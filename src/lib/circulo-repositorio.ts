import type { ContactoCirculo } from "./circulo";
import { RADIO_AVISO_POR_DEFECTO_M, sinPuntoInventado } from "./circulo";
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
/** Los ids de los contactos sin cuenta que esa cuenta dijo que no son suyos. */
const CLAVE_AJENOS = "vecino-seguro:circulo-ajenos:v1";

/**
 * Cada cuenta tiene lo suyo (ADR-139): `dueno` es la dirección que se deriva de la cuenta de Google. Lo
 * guardado antes no lo llevaba, así que esas claves sin dueño no dicen de quién son.
 */
const deCuenta = (clave: string, dueno: string): string => `${clave}:${dueno}`;

/** El dueño cuando el login no está configurado: ahí no hay cuentas que distinguir. */
export const DUENO_SIN_LOGIN = "sin-login";

/**
 * Sin login, los contactos y los avisos van en la clave sin dueño: si la consulta del login falló, o si
 * el login se activa después, la persona los vuelve a encontrar. Los permisos no: por ellos sale la
 * ubicación, y no pueden pasar a quien entre.
 */
const deLista = (clave: string, dueno: string): string =>
  dueno === DUENO_SIN_LOGIN ? clave : deCuenta(clave, dueno);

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
    return Array.isArray(parseado) ? parseado.filter(esContacto).map(sinPuntoInventado) : null;
  } catch {
    return null;
  }
}

const contactosSinCuenta = (): ContactoCirculo[] => {
  if (typeof window === "undefined") return [];
  try {
    const lista = leerContactos(window.localStorage.getItem(CLAVE_CONTACTOS)) ?? [];
    return lista.filter((c) => c.origen !== "demo");
  } catch {
    return [];
  }
};

/**
 * ¿Hay contactos guardados sin cuenta por los que preguntar? No se dan sin más a quien entra: pueden ser
 * de otra persona. A quien ya dijo que no son suyos se le pregunta otra vez solo si aparece alguno
 * nuevo, que es lo que pasa si se vuelve a una versión anterior y se agrega a alguien.
 */
export function hayContactosSinCuenta(dueno: string): boolean {
  if (dueno === DUENO_SIN_LOGIN) return false;
  const ajenos = leerTextos(deCuenta(CLAVE_AJENOS, dueno));
  return contactosSinCuenta().some((c) => !ajenos.has(c.id));
}

/** ¿Dijo que no son suyos y siguen ahí? Pudo ser un error: se le deja volver a revisarlos. */
export const hayContactosAjenos = (dueno: string): boolean =>
  dueno !== DUENO_SIN_LOGIN && !hayContactosSinCuenta(dueno) && contactosSinCuenta().length > 0;

/** Olvida el «No», así que se pregunta otra vez. */
export function revisarContactosSinCuenta(dueno: string): void {
  try {
    window.localStorage.removeItem(deCuenta(CLAVE_AJENOS, dueno));
  } catch {
    // sin almacenamiento: no hay nada que olvidar
  }
}

/** «No»: se quedan donde están, para quien entre después. */
export function dejarContactosSinCuenta(dueno: string): void {
  try {
    window.localStorage.setItem(
      deCuenta(CLAVE_AJENOS, dueno),
      JSON.stringify(contactosSinCuenta().map((c) => c.id)),
    );
  } catch {
    // Sin espacio para anotarlo se vuelve a preguntar la próxima vez.
  }
}

/**
 * Los ids que dejó un borrado en esta carga. El «No» se borra con lo demás de la cuenta; si no se pudo
 * cerrar la sesión y la persona repite el borrado, la segunda vuelta se los llevaría.
 */
const prometidos = new Set<string>();

/**
 * Al borrar una cuenta que dijo «No»: en la lista sin cuenta quedan solo esos contactos, que la app
 * prometió guardar para su dueño. Devuelve la clave que hay que conservar, o null si no queda ninguno.
 */
export function dejarSoloContactosAjenos(
  propias: readonly (string | null | undefined)[],
): string | null {
  for (const d of propias) {
    if (!d) continue;
    for (const id of leerTextos(deCuenta(CLAVE_AJENOS, d.toLowerCase()))) prometidos.add(id);
  }
  const quedan = contactosSinCuenta().filter((c) => prometidos.has(c.id));
  if (quedan.length === 0) return null;
  try {
    window.localStorage.setItem(CLAVE_CONTACTOS, JSON.stringify(quedan));
    return CLAVE_CONTACTOS;
  } catch {
    return null;
  }
}

/**
 * «Sí»: se suman a los de esa cuenta, sin repetir los que ya tiene. Devuelve la lista completa, o null si
 * no cupo: entonces no cambia nada y los de antes siguen donde estaban.
 *
 * Los suyos se leen de lo guardado, porque otra ventana pudo agregar a alguien. `enMemoria` solo vale si
 * esta no pudo guardar.
 */
export function unirContactosSinCuenta(
  dueno: string,
  enMemoria: readonly ContactoCirculo[],
): ContactoCirculo[] | null {
  const suyos = contactosAlDia ? (cargarContactos(dueno) ?? []) : enMemoria;
  const tiene = new Set(suyos.map((c) => c.id));
  const union = [...suyos, ...contactosSinCuenta().filter((c) => !tiene.has(c.id))];
  try {
    const { localStorage } = window;
    const previo = localStorage.getItem(CLAVE_CONTACTOS);
    const copia = JSON.stringify(union);
    try {
      localStorage.setItem(deLista(CLAVE_CONTACTOS, dueno), copia);
    } catch {
      // Con el teléfono casi lleno no caben los dos a la vez: se deja sitio, y si aun así no entra, el
      // original vuelve a su lugar.
      localStorage.removeItem(CLAVE_CONTACTOS);
      try {
        localStorage.setItem(deLista(CLAVE_CONTACTOS, dueno), copia);
      } catch {
        if (previo !== null) localStorage.setItem(CLAVE_CONTACTOS, previo);
        return null;
      }
    }
    contactosAlDia = true;
    localStorage.removeItem(CLAVE_CONTACTOS);
  } catch {
    return null;
  }
  // Los avisos ya vistos van con sus contactos, para no repetirlos. Si no caben, no pasa nada.
  guardarAvisados(dueno, new Set([...leerTextos(CLAVE_AVISADOS), ...cargarAvisados(dueno)]));
  try {
    window.localStorage.removeItem(CLAVE_AVISADOS);
  } catch {
    // sin almacenamiento: no hay nada que quitar
  }
  return union;
}

/**
 * Avisa cuando otra ventana unió los contactos sin cuenta. Esta tiene en memoria la lista de antes y, al
 * guardarla, los borraría. La unión se escribe primero, así que al llegar el aviso ya se puede leer.
 */
export function alUnirContactosEnOtraVentana(avisar: () => void): () => void {
  const oir = (e: StorageEvent) => {
    if (contactosAlDia && e.key === CLAVE_CONTACTOS && e.newValue === null) avisar();
  };
  window.addEventListener("storage", oir);
  return () => window.removeEventListener("storage", oir);
}

export function cargarContactos(dueno: string): ContactoCirculo[] | null {
  if (typeof window === "undefined") return null;
  try {
    return leerContactos(window.localStorage.getItem(deLista(CLAVE_CONTACTOS, dueno)));
  } catch {
    return null;
  }
}

/** Leer ya entrega la lista sin puntos inventados; esto los quita además de lo guardado (ADR-156). */
export function borrarPuntosInventados(dueno: string): void {
  if (typeof window === "undefined") return;
  const lista = cargarContactos(dueno);
  if (lista === null) return;
  try {
    const guardado = window.localStorage.getItem(deLista(CLAVE_CONTACTOS, dueno));
    if (guardado !== JSON.stringify(lista)) guardarContactos(dueno, lista);
  } catch {
    // sin almacenamiento: no hay nada guardado que limpiar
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
    if (!contactosAlDia || (e.key !== null && e.key !== deLista(CLAVE_CONTACTOS, dueno))) return;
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
    window.localStorage.setItem(deLista(CLAVE_CONTACTOS, dueno), JSON.stringify(contactos));
    contactosAlDia = true;
  } catch {
    contactosAlDia = false;
    console.warn("[vecino-seguro] no se pudo guardar el círculo");
  }
}

function leerTextos(clave: string): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const bruto = window.localStorage.getItem(clave);
    if (!bruto) return new Set();
    const parseado: unknown = JSON.parse(bruto);
    return new Set(Array.isArray(parseado) ? parseado.filter((x) => typeof x === "string") : []);
  } catch {
    return new Set();
  }
}

export const cargarAvisados = (dueno: string): Set<string> =>
  leerTextos(deLista(CLAVE_AVISADOS, dueno));

export function guardarAvisados(dueno: string, claves: ReadonlySet<string>): void {
  if (typeof window === "undefined") return;
  try {
    // Se conservan solo las ultimas: la lista no tiene por que crecer sin limite.
    window.localStorage.setItem(
      deLista(CLAVE_AVISADOS, dueno),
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
    for (const clave of [CLAVE_CONTACTOS, CLAVE_AVISADOS]) {
      window.localStorage.removeItem(deLista(clave, dueno));
    }
    window.localStorage.removeItem(deCuenta(CLAVE_OTORGADOS, dueno));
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
 * Los permisos vigentes de cuando se guardaban sin cuenta. No se sabe quién los aceptó, así que no se
 * envía nada con ellos: se pide aceptar otra vez.
 */
export const permisosSinCuentaActivos = (ahora: number): OtorgamientoCirculo[] =>
  leerOtorgamientos(CLAVE_OTORGADOS).filter((o) => vigenciaDe(o, ahora) === "activo");

/** Quien los quita tiene que cortarlos además en el canal: ahí puede seguir el último punto. */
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
