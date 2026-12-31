import { FIN_RECIENTE_MS } from "@/lib/circulo-compartir";

/**
 * Las frases de «dejó de compartir» que la persona cerró en el Mapa (VS-74). Guarda solo a qué hora terminó cada
 * plazo y el código interno del contacto: ni nombre ni ubicación. Lleva el prefijo de la app, así que «Borrar mis
 * datos» se la lleva.
 */
export const CLAVE_PLAZOS_CERRADOS = "vecino-seguro:mapa-plazos-cerrados:v1";

type Almacen = Pick<Storage, "getItem" | "setItem">;

function almacenDelNavegador(): Almacen | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

export function leerPlazosCerrados(almacen: Almacen | null = almacenDelNavegador()): ReadonlySet<string> {
  try {
    const guardado: unknown = JSON.parse(almacen?.getItem(CLAVE_PLAZOS_CERRADOS) ?? "[]");
    return new Set(Array.isArray(guardado) ? guardado.filter((v): v is string => typeof v === "string") : []);
  } catch {
    return new Set();
  }
}

/** Suma las que se cierran ahora y olvida las de hace más de lo que dura una frase: ya no pueden volver a salir. */
export function cerrarPlazos(
  previos: ReadonlySet<string>,
  nuevos: readonly string[],
  ahora: number,
  almacen: Almacen | null = almacenDelNavegador(),
): ReadonlySet<string> {
  const vigentes = [...previos, ...nuevos].filter((clave) => ahora - Number.parseInt(clave, 10) < FIN_RECIENTE_MS);
  const cerrados = new Set(vigentes);
  try {
    almacen?.setItem(CLAVE_PLAZOS_CERRADOS, JSON.stringify([...cerrados]));
  } catch {
    // Sin almacenamiento queda cerrada mientras la pantalla siga abierta.
  }
  return cerrados;
}
