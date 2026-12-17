import type { ReportePublico } from "../../../src/lib/api/contrato";
import { recompensaTrasCorroborar } from "../../../src/lib/antisybil";
import type { FilaReporte } from "../puertos";

const mismaDireccion = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/**
 * Unica puerta de salida de un reporte. Construye `ReportePublico` campo a campo: la
 * direccion pseudonima del autor y la lista de corroboradores NUNCA salen de aqui.
 * `esMio` y `corroboradoPorMi` se calculan en el servidor para quien consulta con sesion.
 */
export function aReportePublico(fila: FilaReporte, miDireccion: string | null): ReportePublico {
  const corroboraciones = fila.corroboradores.length;
  return {
    id: fila.id,
    categoria: fila.categoria,
    descripcion: fila.descripcion,
    coordenada: fila.coordenada,
    zonaId: fila.zonaId,
    zonaNombre: fila.zonaNombre,
    creadoEn: fila.creadoEn,
    autorSeudonimo: fila.autorSeudonimo,
    contentHash: fila.contentHash,
    evidenciaCid: fila.evidenciaCid,
    corroboraciones,
    recompensa: recompensaTrasCorroborar(corroboraciones),
    registro: fila.registro,
    esMio: miDireccion !== null && mismaDireccion(fila.autorDireccion, miDireccion),
    corroboradoPorMi:
      miDireccion !== null && fila.corroboradores.some((d) => mismaDireccion(d, miDireccion)),
  };
}
