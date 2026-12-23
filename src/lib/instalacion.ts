/**
 * Cuándo invitar a instalar la app (PWA). Nunca en la primera visita; se puede cerrar con
 * "Ahora no" y no vuelve a salir por 30 días. Funciones puras: reciben `ahora`.
 */
export const DIAS_SIN_MOLESTAR = 30;
export const CLAVE_INSTALACION = "vecino-seguro:instalacion:v1";

export interface EstadoInstalacion {
  visitas: number;
  /** Hasta cuándo no se vuelve a invitar (epoch ms), o null si no se descartó. */
  descartadoHasta: number | null;
}

export type Plataforma = "android" | "ios" | "escritorio";

export const ESTADO_INICIAL: EstadoInstalacion = { visitas: 0, descartadoHasta: null };

export function debeInvitar(
  estado: EstadoInstalacion,
  ahora: number,
  yaInstalada: boolean,
): boolean {
  if (yaInstalada || estado.visitas < 2) return false;
  return estado.descartadoHasta === null || ahora >= estado.descartadoHasta;
}

export function descartar(estado: EstadoInstalacion, ahora: number): EstadoInstalacion {
  return { ...estado, descartadoHasta: ahora + DIAS_SIN_MOLESTAR * 86_400_000 };
}

export function plataformaDe(userAgent: string, tocaPantalla: boolean): Plataforma {
  if (/iPhone|iPad|iPod/i.test(userAgent)) return "ios";
  // iPadOS 13+ se presenta como Mac: lo delata la pantalla táctil.
  if (/Macintosh/i.test(userAgent) && tocaPantalla) return "ios";
  if (/Android/i.test(userAgent)) return "android";
  return "escritorio";
}

export function leerEstado(bruto: string | null): EstadoInstalacion {
  if (!bruto) return ESTADO_INICIAL;
  try {
    const v = JSON.parse(bruto) as Partial<EstadoInstalacion> | null;
    return {
      visitas: typeof v?.visitas === "number" && v.visitas >= 0 ? Math.floor(v.visitas) : 0,
      descartadoHasta: typeof v?.descartadoHasta === "number" ? v.descartadoHasta : null,
    };
  } catch {
    return ESTADO_INICIAL;
  }
}
