import { variablesCompletas, NOMBRES_DE_VARIABLES } from "./variables";
import type { EstiloApp } from "./tipos";

/**
 * Lo que se guarda en el teléfono (ADR-118): la elección del vecino, nada más. Nunca viaja
 * al servidor. `public/aplicar-estilo.js` lee esta misma clave antes de pintar, por eso el
 * formato lleva ya las variables resueltas y el script solo acepta hex estricto y `rem`.
 */
export const CLAVE_ESTILO = "vecino-seguro:estilo:v1";

export interface SeleccionGuardada {
  v: 1;
  id: string;
  esquema: EstiloApp["esquema"];
  contraste: EstiloApp["contraste"];
  variables: Record<string, string>;
}

type Almacen = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function almacenLocal(): Almacen | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

export function seleccionDe(estilo: EstiloApp): SeleccionGuardada {
  return {
    v: 1,
    id: estilo.id,
    esquema: estilo.esquema,
    contraste: estilo.contraste,
    variables: variablesCompletas(estilo),
  };
}

export function guardarSeleccion(
  estilo: EstiloApp,
  almacen: Almacen | null = almacenLocal(),
): void {
  try {
    almacen?.setItem(CLAVE_ESTILO, JSON.stringify(seleccionDe(estilo)));
  } catch {
    // Sin espacio o en modo privado: el estilo vale esta sesión y ya.
  }
}

/**
 * Vuelve a guardar la elección si su paleta en el catálogo cambió desde que se guardó. Sin esto, el
 * script de arranque pintaría la vieja en cada carga y la app la corregiría al hidratar; así pasa
 * una sola vez. Compara solo lo que ese script aplica. Es para los estilos incluidos: los propios
 * no salen del catálogo.
 */
export function ponerAlDiaSeleccion(
  incluido: EstiloApp,
  guardada: SeleccionGuardada,
  almacen: Almacen | null = almacenLocal(),
): boolean {
  const actual = seleccionDe(incluido);
  if (
    guardada.id === actual.id &&
    guardada.esquema === actual.esquema &&
    guardada.contraste === actual.contraste &&
    NOMBRES_DE_VARIABLES.every((n) => guardada.variables[n] === actual.variables[n])
  ) {
    return false;
  }
  guardarSeleccion(incluido, almacen);
  return true;
}

/** Solo devuelve algo con la forma esperada; lo demás se trata como «no hay nada guardado». */
export function leerSeleccion(almacen: Almacen | null = almacenLocal()): SeleccionGuardada | null {
  try {
    const crudo = almacen?.getItem(CLAVE_ESTILO);
    if (!crudo) return null;
    const dato: unknown = JSON.parse(crudo);
    if (typeof dato !== "object" || dato === null) return null;
    const s = dato as Partial<SeleccionGuardada>;
    if (s.v !== 1 || typeof s.id !== "string") return null;
    if (s.esquema !== "claro" && s.esquema !== "oscuro") return null;
    if (typeof s.variables !== "object" || s.variables === null) return null;
    return s as SeleccionGuardada;
  } catch {
    return null;
  }
}

/** Hay algo guardado que `leerSeleccion` no acepta: dañado o editado a mano. */
export function seleccionIlegible(almacen: Almacen | null = almacenLocal()): boolean {
  try {
    return almacen?.getItem(CLAVE_ESTILO) != null && leerSeleccion(almacen) === null;
  } catch {
    return false;
  }
}

export function borrarSeleccion(almacen: Almacen | null = almacenLocal()): void {
  try {
    almacen?.removeItem(CLAVE_ESTILO);
  } catch {
    // Nada que hacer.
  }
}

/** Las variables que el script de arranque aplica; cualquier otra se ignora. */
export const VARIABLES_PERMITIDAS: readonly string[] = NOMBRES_DE_VARIABLES;
