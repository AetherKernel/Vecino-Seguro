export const EXCLUIDOS: Readonly<Record<string, string>>;
export const NO_ATIENDE_URGENCIAS: RegExp;
export const PUNTOS_CORREGIDOS: Readonly<Record<string, { lat: number; lon: number }>>;
export function corregirHospitales<T extends { id: string; nombre: string; lat: number; lon: number }>(
  lista: readonly T[],
): T[];
