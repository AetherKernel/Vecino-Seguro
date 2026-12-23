/**
 * Qué conexión tiene la persona (ADR-119). El mapa vectorial pesa unos 270 KB comprimidos más
 * que el de respaldo, así que con ahorro de datos o una conexión lenta se abre directamente el
 * mapa ligero y la persona decide si quiere el completo.
 *
 * `navigator.connection` no existe en todos los navegadores (Safari): sin dato no se puede
 * decir que la conexión sea lenta, pero tampoco que sea buena para gastar datos por adelantado.
 */

export interface DatosConexion {
  saveData?: boolean;
  effectiveType?: string;
  /** `wifi`, `cellular`, `ethernet`… Solo Chrome en Android lo expone. */
  type?: string;
}

const LENTAS = new Set(["slow-2g", "2g", "3g"]);

export function leerConexion(): DatosConexion | null {
  if (typeof navigator === "undefined") return null;
  return (navigator as Navigator & { connection?: DatosConexion }).connection ?? null;
}

/** Ahorro de datos activado o conexión 2G/3G: el mapa completo no se descarga solo. */
export function conexionLenta(c: DatosConexion | null = leerConexion()): boolean {
  if (!c) return false;
  return c.saveData === true || (c.effectiveType !== undefined && LENTAS.has(c.effectiveType));
}

/**
 * Solo se adelanta la descarga, sin que la persona lo pida, si el navegador CONFIRMA que no es
 * una conexión de datos móviles: wifi o cable, y sin ahorro de datos. Con un plan prepago,
 * 280 KB que nadie pidió cuestan dinero. Un navegador que no lo dice (Safari, Firefox) cuenta
 * como «no confirmado»: el mapa se descarga al tocar «Mapa», no antes.
 */
export function puedePrecargar(c: DatosConexion | null = leerConexion()): boolean {
  if (!c) return false;
  return c.saveData !== true && (c.type === "wifi" || c.type === "ethernet");
}

/** La persona mostró que quiere el mapa (tocó «Mapa»): se puede empezar a bajarlo si la conexión no es lenta. */
export function puedeAdelantarAlTocar(c: DatosConexion | null = leerConexion()): boolean {
  return !conexionLenta(c);
}
