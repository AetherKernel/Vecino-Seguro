import { createHash } from "node:crypto";
import type { FilaDeLista, Repositorio } from "./puertos";

/**
 * La lista de avisos que cada instancia tiene en memoria, puesta al dia sin volver a traerla entera (ADR-164).
 *
 * Los avisos se reparten en 256 grupos segun su id. La base manda una huella por grupo y solo se leen los grupos cuya
 * huella cambio. El reparto no depende de la fecha ni del lugar: tras un sismo todo lo nuevo es del mismo dia y de los
 * mismos barrios, y aun asi cada aviso cae en un grupo de pocos.
 */
export interface ListaEnMemoria {
  version: string;
  huellas: ReadonlyMap<string, string>;
  /** Del mas nuevo al mas viejo. */
  filas: FilaDeLista[];
}

/** El mismo calculo que hace la base: `left(md5(id), 2)`. */
export const grupoDe = (id: string): string => createHash("md5").update(id).digest("hex").slice(0, 2);

/** El orden se fija aqui y no en la base: dos instancias tienen que armar la misma lista. */
const masNuevoPrimero = (a: FilaDeLista, b: FilaDeLista) => b.creadoEn - a.creadoEn || (a.id < b.id ? -1 : 1);

export async function ponerAlDia(
  repo: Pick<Repositorio, "versionDeReportes" | "huellasDeReportes" | "listarReportes">,
  previa: ListaEnMemoria | null,
  opciones: { desde: number; limite: number },
): Promise<ListaEnMemoria> {
  // La version, despues las huellas y al final los avisos: si algo cambia en medio, la siguiente vez se nota y se relee.
  const version = await repo.versionDeReportes(opciones);
  if (previa?.version === version) return previa;
  const huellas = await repo.huellasDeReportes(opciones);
  const igual = (grupo: string) => huellas.has(grupo) && huellas.get(grupo) === previa?.huellas.get(grupo);
  const cambiaron = [...huellas.keys()].filter((grupo) => !igual(grupo));
  const quedan = previa?.filas.filter((fila) => igual(grupoDe(fila.id))) ?? [];
  const leidas = cambiaron.length > 0 ? await repo.listarReportes({ ...opciones, grupos: cambiaron }) : [];
  // Un aviso publicado y borrado entre las huellas y esta lectura vendria aqui, y despues su grupo volveria a tener la
  // misma huella: se quedaria a la vista. Si algo cambio mientras se leia, la siguiente vez estos grupos se leen de nuevo.
  if (cambiaron.length > 0 && (await repo.versionDeReportes(opciones)) !== version) {
    for (const grupo of cambiaron) huellas.delete(grupo);
  }
  return { version, huellas, filas: [...quedan, ...leidas].sort(masNuevoPrimero) };
}
