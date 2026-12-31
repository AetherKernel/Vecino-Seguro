import type { CompletaDesdePorCategoria, ReciboBreve, ReportePublico } from "../../../src/lib/api/contrato";
import type { FilaDeLista } from "../puertos";

const mismaDireccion = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/**
 * Unica puerta de salida de un reporte. Construye `ReportePublico` campo a campo: la
 * direccion pseudonima del autor y la lista de corroboradores NUNCA salen de aqui.
 * `esMio` y `corroboradoPorMi` se calculan en el servidor para quien consulta con sesion.
 */
export function aReportePublico<R extends ReciboBreve>(
  fila: FilaDeLista<R>,
  miDireccion: string | null,
): Omit<ReportePublico, "registro"> & { registro: R } {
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
    corroboraciones: fila.corroboradores.length,
    oculto: fila.oculto,
    registro: fila.registro,
    esMio: miDireccion !== null && mismaDireccion(fila.autorDireccion, miDireccion),
    corroboradoPorMi:
      miDireccion !== null && fila.corroboradores.some((d) => mismaDireccion(d, miDireccion)),
  };
}

/**
 * Los `limite` avisos mas nuevos de cada categoria (ADR-170). `filas` llega del mas nuevo al mas viejo.
 * `completaDesde`: desde esa hora no falta ninguno de ninguna categoria; `null` si caben todos.
 * `completaDesdePorCategoria`: lo mismo para cada categoria recortada; las enteras no salen.
 */
export function recortarLista<F extends Pick<FilaDeLista, "categoria" | "creadoEn">>(
  filas: readonly F[],
  limite: number,
): { filas: F[]; completaDesde: number | null; completaDesdePorCategoria: CompletaDesdePorCategoria } {
  const puestos = new Map<string, number>();
  const porCategoria: CompletaDesdePorCategoria = {};
  let completaDesde: number | null = null;
  const caben = filas.filter((fila) => {
    const puesto = (puestos.get(fila.categoria) ?? 0) + 1;
    puestos.set(fila.categoria, puesto);
    if (puesto <= limite) return true;
    // Un milisegundo despues del mas nuevo que se queda fuera: el primero en salirse, de su categoria y de todas.
    const corte = (porCategoria[fila.categoria] ??= fila.creadoEn + 1);
    completaDesde ??= corte;
    return false;
  });
  return { filas: caben, completaDesde, completaDesdePorCategoria: porCategoria };
}
