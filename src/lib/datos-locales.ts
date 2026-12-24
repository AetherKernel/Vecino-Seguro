/**
 * Borrado de los datos que la app guarda en el teléfono.
 *
 * Todo lo que Vecino Seguro guarda en el navegador lleva el prefijo `vecino-seguro:`
 * (reportes, Círculo, alias, respuestas de sismos, avisos ya vistos). Borrar por prefijo
 * evita tener una lista que se quede atrás cuando se agrega una clave nueva.
 *
 * Recibe los almacenes por parámetro para probarlo sin navegador.
 */

export const PREFIJO_DATOS_LOCALES = "vecino-seguro:";

export interface AlmacenBorrable {
  readonly length: number;
  key(indice: number): string | null;
  removeItem(clave: string): void;
}

/** Quita las claves de la app de un almacén y devuelve cuántas quitó. */
export function borrarClavesDeLaApp(almacen: AlmacenBorrable): number {
  const claves: string[] = [];
  for (let i = 0; i < almacen.length; i += 1) {
    const clave = almacen.key(i);
    if (clave?.startsWith(PREFIJO_DATOS_LOCALES)) claves.push(clave);
  }
  for (const clave of claves) almacen.removeItem(clave);
  return claves.length;
}

type AlmacenLegible = Pick<AlmacenBorrable, "length" | "key"> & {
  getItem?(clave: string): string | null;
};

const VALORES_VACIOS: ReadonlySet<string> = new Set(["", "[]", "{}", "null"]);

/**
 * ¿Hay algo de la app guardado en el teléfono? `null` si el navegador no deja mirarlo: ahí la
 * pantalla de borrado no afirma nada y deja el botón disponible. Sirve para decir «no hay nada
 * que borrar» en vez de dejar un botón que no hace nada (V2-030).
 */
export function hayDatosLocales(
  almacenes?: readonly AlmacenLegible[],
): boolean | null {
  try {
    // Dentro del `try`: con el almacenamiento bloqueado, tomarlo ya lanza un error.
    const mirar: readonly AlmacenLegible[] = almacenes ?? tomarAlmacenes();
    for (const almacen of mirar) {
      for (let i = 0; i < almacen.length; i += 1) {
        const clave = almacen.key(i);
        if (!clave?.startsWith(PREFIJO_DATOS_LOCALES)) continue;
        // La app escribe listas vacías al abrirse (`[]`): eso no es nada que borrar.
        if (!VALORES_VACIOS.has(almacen.getItem?.(clave) ?? "?")) return true;
      }
    }
    return false;
  } catch {
    return null;
  }
}

/**
 * ¿La pantalla de borrado puede decir «no hay nada que borrar»? Solo sin sesión, sin identidad en
 * el estado de la app y con el almacén vacío. Una sola mirada al montar no basta: la identidad y los
 * datos de demostración se escriben después, así que el estado se vuelve a mirar cuando cambian
 * (V2-030). No depende de «cargando»: sin identidad la app no lee reportes y no termina nunca.
 */
export function sinNadaQueBorrar(estado: {
  hayDatos: boolean | null;
  conSesion: boolean;
  hayIdentidad: boolean;
}): boolean {
  return estado.hayDatos === false && !estado.conSesion && !estado.hayIdentidad;
}

/** Borra los datos de la app del teléfono. Devuelve false si el navegador no deja tocarlos. */
export function borrarDatosLocales(almacenes?: readonly AlmacenBorrable[]): boolean {
  try {
    for (const almacen of almacenes ?? tomarAlmacenes()) borrarClavesDeLaApp(almacen);
    return true;
  } catch {
    return false;
  }
}

function tomarAlmacenes(): AlmacenBorrable[] {
  if (typeof window === "undefined") return [];
  return [window.localStorage, window.sessionStorage];
}

/**
 * Si hay que crear el alias y la clave locales en esta pantalla. Con la pantalla de
 * «Borrar mis datos» abierta no: lo recién borrado no debe reaparecer al instante (V1-025).
 * En cuanto la persona va a otra pantalla, se crean como siempre.
 */
export function debeCrearIdentidad(pathname: string | null, idCuenta: string | null): boolean {
  if (idCuenta) return true;
  return pathname !== "/borrar-cuenta";
}
