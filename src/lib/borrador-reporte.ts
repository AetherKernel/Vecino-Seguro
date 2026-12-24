import type { IdCategoria } from "./tipos";

/**
 * El aviso a medio llenar, fuera de la pantalla que lo escribe. Al volver de la cámara sin señal la
 * sesión se cae un momento, la puerta de acceso quita Reportar y con él se iban el texto y la foto.
 *
 * Solo en memoria, nunca en el teléfono: puede llevar una foto y es de una cuenta concreta. Se olvida al
 * publicar, empezar de nuevo, salir de Reportar, cambiar de cuenta o cerrar sesión.
 */
export interface BorradorReporte {
  categoria: IdCategoria | null;
  descripcion: string;
  archivo: File | null;
}

const VACIO: BorradorReporte = { categoria: null, descripcion: "", archivo: null };

let guardado: { cuenta: string | null; borrador: BorradorReporte } | null = null;
const oyentes = new Set<() => void>();

const poner = (nuevo: typeof guardado) => {
  if (nuevo === guardado) return;
  guardado = nuevo;
  for (const avisar of oyentes) avisar();
};

/** `cuenta` es null si el login no está configurado. Lo de otra cuenta no se ve. */
export const leerBorrador = (cuenta: string | null): BorradorReporte =>
  guardado?.cuenta === cuenta ? guardado.borrador : VACIO;

export const borradorEnElServidor = (): BorradorReporte => VACIO;

export function suscribirBorrador(avisar: () => void): () => void {
  oyentes.add(avisar);
  return () => void oyentes.delete(avisar);
}

export function escribirBorrador(cuenta: string | null, parte: Partial<BorradorReporte>): void {
  poner({ cuenta, borrador: { ...leerBorrador(cuenta), ...parte } });
}

/**
 * La foto se termina de limpiar un rato después de elegirla. Si mientras tanto ese aviso ya no está
 * (se publicó, entró otra cuenta), no lo revive.
 */
export function anotarFoto(cuenta: string | null, archivo: File | null): void {
  if (guardado?.cuenta === cuenta) escribirBorrador(cuenta, { archivo });
}

export const olvidarBorrador = (): void => poner(null);

/** Con otra cuenta en la sesión, lo de la anterior sobra. */
export function olvidarBorradorDeOtra(cuenta: string): void {
  if (guardado && guardado.cuenta !== cuenta) poner(null);
}
