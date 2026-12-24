export interface TelefonoRevisado {
  telefono: string | null;
  motivo: string;
  fuente: string;
  /** Día en que se comprobó, AAAA-MM-DD. */
  fecha: string;
}
export const TELEFONOS: Readonly<Record<string, TelefonoRevisado>>;
