/**
 * Las tres notas que cruzan la salida a Google: el código que quedó a medias, el aviso del que se salió y la
 * invitación abierta sin sesión (ADR-176). Van en `localStorage`: con el service worker instalado, al volver de otro
 * sitio el navegador puede entregar una copia vieja de `sessionStorage`. Como ahí no mueren con la pestaña, llevan
 * hora, caducan, sirven una vez y se borran al cerrar sesión. «Borrar mis datos» las quita por su prefijo. La
 * invitación que ya leyó una cuenta lleva su dirección seudónima (ADR-139): solo esa cuenta la vuelve a recibir. Si
 * la invitación vence sin decidirse queda una marca sin el enlace, para decirlo una vez.
 */
export const CLAVE_CODIGO_POR_CREAR = "vecino-seguro:codigo-por-crear";
export const CLAVE_AVISO_ANTES_DE_GOOGLE = "vecino-seguro:aviso-antes-de-google";
export const CLAVE_INVITACION_PENDIENTE = "vecino-seguro:invitacion-pendiente";
export const CLAVE_INVITACION_VENCIDA = "vecino-seguro:invitacion-vencida";
const CLAVES = [CLAVE_CODIGO_POR_CREAR, CLAVE_AVISO_ANTES_DE_GOOGLE, CLAVE_INVITACION_PENDIENTE];

/** Lo que alcanza para elegir la cuenta, recordar la clave y aceptar los términos. */
export const NOTA_VALE_MS = 10 * 60_000;
/** Cuánto se recuerda que venció, contado desde que empezó a valer: recargar no lo alarga. */
export const MARCA_VALE_MS = 60 * 60_000;

/** Como función: con el almacenamiento bloqueado, nombrar `localStorage` ya lanza un error. */
export type AlmacenDeNotas = () => Pick<Storage, "getItem" | "setItem" | "removeItem">;

const vigente = (en: unknown, ahora: number): boolean =>
  typeof en === "number" && ahora >= en && ahora - en <= NOTA_VALE_MS;

const leer = (guardado: string): Record<string, unknown> => {
  try {
    const valor: unknown = JSON.parse(guardado);
    return typeof valor === "object" && valor !== null ? (valor as Record<string, unknown>) : {};
  } catch {
    return {};
  }
};

export function borrarNotasDeSalida(almacen: AlmacenDeNotas): void {
  try {
    for (const clave of [...CLAVES, CLAVE_INVITACION_VENCIDA]) almacen().removeItem(clave);
  } catch {
    // Con el almacenamiento bloqueado tampoco se anotó nada.
  }
}

/** En cada carga: una nota que ya no sirve no se queda en el teléfono. */
export function borrarNotasVencidas(almacen: AlmacenDeNotas, ahora: number): void {
  try {
    for (const clave of CLAVES) {
      const guardado = almacen().getItem(clave);
      if (guardado === null || vigente(leer(guardado).en, ahora)) continue;
      if (clave === CLAVE_INVITACION_PENDIENTE) cerrarVencida(almacen, leer(guardado), ahora);
      else almacen().removeItem(clave);
    }
    const marca = almacen().getItem(CLAVE_INVITACION_VENCIDA);
    if (marca !== null && !seRecuerda(leer(marca).en, ahora)) almacen().removeItem(CLAVE_INVITACION_VENCIDA);
  } catch {
    // Con el almacenamiento bloqueado no hay nada que limpiar.
  }
}

const seRecuerda = (en: unknown, ahora: number): boolean =>
  typeof en === "number" && ahora > en + NOTA_VALE_MS && ahora <= en + MARCA_VALE_MS;

/** Se va el enlace; queda la hora y, si una cuenta la leyó, cuál, para no decírselo a otra. */
function cerrarVencida(almacen: AlmacenDeNotas, { en, cuenta }: Record<string, unknown>, ahora: number): void {
  almacen().removeItem(CLAVE_INVITACION_PENDIENTE);
  if (seRecuerda(en, ahora)) almacen().setItem(CLAVE_INVITACION_VENCIDA, JSON.stringify({ en, cuenta }));
}

/** La invitación con la que se llegó sin sesión: entrar recarga la app y el fragmento no sobrevive. */
export function anotarInvitacion(
  almacen: AlmacenDeNotas,
  fragmento: string,
  ahora: number,
  cuenta: string | null = null,
): void {
  try {
    const nota = { fragmento, en: ahora, ...(cuenta === null ? {} : { cuenta }) };
    // Con una invitación abierta ya no hay que decir que otra venció.
    almacen().removeItem(CLAVE_INVITACION_VENCIDA);
    almacen().setItem(CLAVE_INVITACION_PENDIENTE, JSON.stringify(nota));
  } catch {
    // Sin almacenamiento hay que volver a abrir el enlace.
  }
}

/** La invitación vigente, sea de quien sea. La vencida deja su marca; la ilegible se borra. */
function notaDeInvitacion(
  almacen: AlmacenDeNotas,
  ahora: number,
): { fragmento: string; en: number; cuenta: unknown } | null {
  try {
    const guardado = almacen().getItem(CLAVE_INVITACION_PENDIENTE);
    if (guardado === null) return null;
    const { fragmento, en, cuenta } = leer(guardado);
    if (typeof fragmento === "string" && typeof en === "number" && vigente(en, ahora)) return { fragmento, en, cuenta };
    cerrarVencida(almacen, { en, cuenta }, ahora);
    return null;
  } catch {
    return null;
  }
}

/** Si hay una vigente que leer. De quién es se comprueba al pedirla. */
export function hayInvitacionGuardada(almacen: AlmacenDeNotas, ahora: number): boolean {
  return notaDeInvitacion(almacen, ahora) !== null;
}

/**
 * El fragmento guardado, o "" si no hay, ya venció o lo leyó otra cuenta. No lo borra: se borra al haberlo leído el
 * Círculo.
 */
export function invitacionGuardada(almacen: AlmacenDeNotas, ahora: number, cuenta: string | null = null): string {
  const nota = notaDeInvitacion(almacen, ahora);
  return nota !== null && (nota.cuenta === undefined || nota.cuenta === cuenta) ? nota.fragmento : "";
}

/**
 * El Círculo la leyó con sesión: queda guardada para esa cuenta (ADR-176). La hora de ahora la lleva solo la que
 * venía en la dirección; la que salió de lo guardado conserva la suya, así que recargar no alarga sus 10 minutos.
 */
export function anotarInvitacionLeida(
  almacen: AlmacenDeNotas,
  { fragmento, enLaDireccion, cuenta }: { fragmento: string; enLaDireccion: boolean; cuenta: string | null },
  ahora: number,
): void {
  if (enLaDireccion) return anotarInvitacion(almacen, fragmento, ahora, cuenta);
  const nota = notaDeInvitacion(almacen, ahora);
  if (nota?.fragmento === fragmento && cuenta !== null) anotarInvitacion(almacen, fragmento, nota.en, cuenta);
}

/** Renueva la hora de la invitación vigente que ninguna cuenta ha leído. */
function renovarInvitacion(almacen: AlmacenDeNotas, ahora: number): void {
  const nota = notaDeInvitacion(almacen, ahora);
  if (nota !== null && nota.cuenta === undefined) anotarInvitacion(almacen, nota.fragmento, ahora);
}

/**
 * Al salir de una pantalla hacia Google o a Inicio: la invitación que sigue en la dirección se anota con la hora de
 * ahora, y la dirección queda sin el enlace. Si no se pudo anotar, se queda donde estaba. Sin enlace en la dirección,
 * solo la puerta de acceso renueva la que ya guardó.
 */
export function guardarInvitacionAlSalir(
  almacen: AlmacenDeNotas,
  ventana: { location: Pick<Location, "pathname" | "search" | "hash">; history: Pick<History, "replaceState"> },
  ahora: number,
  desdeLaPuerta = false,
): void {
  const { pathname, search, hash } = ventana.location;
  if (pathname !== "/circulo" || !hash.startsWith("#v=")) {
    if (desdeLaPuerta) renovarInvitacion(almacen, ahora);
    return;
  }
  anotarInvitacion(almacen, hash, ahora);
  if (invitacionGuardada(almacen, ahora) !== hash) return;
  ventana.history.replaceState({}, "", pathname + search);
}

/** Si quizá haya que decir que una invitación se cerró sola, antes de saber la cuenta: para guardarle el sitio (ADR-180). */
export function puedeHaberInvitacionVencida(almacen: AlmacenDeNotas, ahora: number): boolean {
  try {
    return [CLAVE_INVITACION_PENDIENTE, CLAVE_INVITACION_VENCIDA].some((clave) => {
      const guardado = almacen().getItem(clave);
      return guardado !== null && seRecuerda(leer(guardado).en, ahora);
    });
  } catch {
    return false;
  }
}

/**
 * Si hay que decirle a esta cuenta que su invitación se cerró sola: solo si nadie la había leído o la leyó ella.
 * No borra la marca: eso es al haberlo dicho (`olvidarInvitacion`).
 */
export function hayInvitacionVencida(almacen: AlmacenDeNotas, ahora: number, cuenta: string | null): boolean {
  if (notaDeInvitacion(almacen, ahora) !== null) return false;
  try {
    const guardado = almacen().getItem(CLAVE_INVITACION_VENCIDA);
    if (guardado === null) return false;
    const marca = leer(guardado);
    return seRecuerda(marca.en, ahora) && (marca.cuenta === undefined || marca.cuenta === cuenta);
  } catch {
    return false;
  }
}

/** Ya está decidida, vista o dicha: ni la invitación ni su marca hacen falta. */
export function olvidarInvitacion(almacen: AlmacenDeNotas): void {
  try {
    almacen().removeItem(CLAVE_INVITACION_PENDIENTE);
    almacen().removeItem(CLAVE_INVITACION_VENCIDA);
  } catch {
    // Sin almacenamiento no hay nada que limpiar.
  }
}
