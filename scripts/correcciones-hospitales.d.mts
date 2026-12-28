interface Ficha {
  id: string;
  nombre: string;
  lat: number | null;
  lon: number | null;
}
export const INCLUIDOS: Readonly<Record<string, string>>;
export const EXCLUIDOS: Readonly<Record<string, string>>;
export const NO_ATIENDE_URGENCIAS: RegExp;
export const CORREGIDOS: Readonly<
  Record<
    string,
    { nombre?: string; direccion?: string; lat?: number; lon?: number; telefono?: string | null; horario?: null }
  >
>;
export const PUNTOS_REVISADOS: Readonly<Record<string, { lat: number; lon: number }>>;
export function corregirHospitales<T extends Ficha>(lista: readonly T[]): T[];
export function ubicarConOsm<T extends Ficha>(renipress: readonly T[], osm: readonly Ficha[]): T[];
