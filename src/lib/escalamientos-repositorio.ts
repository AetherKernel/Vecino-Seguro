import type { Escalamiento } from "./tipos";

/**
 * Avisos a la autoridad que ya hizo este dispositivo, por id de reporte.
 *
 * El aviso es una accion de quien lo envia, no un dato del reporte compartido: se queda
 * en el telefono aunque los reportes vengan del servidor.
 */

const CLAVE = "vecino-seguro:escalamientos:v1";

export type MapaEscalamientos = Record<string, Escalamiento>;

export function cargarEscalamientos(): MapaEscalamientos {
  if (typeof window === "undefined") return {};
  try {
    const bruto = window.localStorage.getItem(CLAVE);
    if (!bruto) return {};
    const datos: unknown = JSON.parse(bruto);
    return typeof datos === "object" && datos !== null && !Array.isArray(datos)
      ? (datos as MapaEscalamientos)
      : {};
  } catch {
    return {};
  }
}

export function guardarEscalamientos(mapa: MapaEscalamientos): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(CLAVE, JSON.stringify(mapa));
  } catch {
    console.warn("[vecino-seguro] no se pudo guardar el aviso en el dispositivo");
  }
}

export function limpiarEscalamientos(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(CLAVE);
  } catch {
    // sin almacenamiento: nada que limpiar
  }
}
