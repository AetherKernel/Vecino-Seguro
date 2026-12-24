import estilosJson from "@/data/estilos.json";
import { ID_ESTILO_POR_DEFECTO, type EstiloApp } from "./tipos";
import { validarEstilo } from "./validar";

/**
 * Los cinco estilos que vienen con la app (ADR-118). Salen de `src/data/estilos.json` y
 * pasan por el mismo validador que pasará cualquier estilo futuro: el que no pase no se
 * ofrece.
 */
export const ESTILOS_INCLUIDOS: readonly EstiloApp[] = (estilosJson as unknown[]).flatMap((e) => {
  const r = validarEstilo(e);
  return r.ok ? [r.estilo] : [];
});

export function estiloPorId(id: string | null | undefined): EstiloApp | undefined {
  return ESTILOS_INCLUIDOS.find((e) => e.id === id);
}

/** El de fábrica. Si por un error de datos faltara, se cae al primero que haya. */
export function estiloPorDefecto(): EstiloApp {
  const deFabrica = estiloPorId(ID_ESTILO_POR_DEFECTO) ?? ESTILOS_INCLUIDOS[0];
  if (!deFabrica) throw new Error("No hay ningún estilo válido: revisa src/data/estilos.json");
  return deFabrica;
}
