/**
 * Una pantalla que no se pudo descargar (corte de red, o versión nueva de la app publicada
 * mientras estaba abierta). React recuerda ese fallo: `reset()` vuelve a lanzar el mismo error,
 * así que solo se sale recargando la página (V2-045).
 */
export function esFalloDeDescarga(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  return (
    error.name === "ChunkLoadError" ||
    /loading (css )?chunk .+ failed|dynamically imported module|importing a module script failed/i.test(
      error.message,
    )
  );
}

/**
 * Recarga solo si el servidor responde. Recargar sin red cambiaría esta pantalla, que muestra los
 * teléfonos de emergencia, por la página de error del navegador.
 */
export async function recargarSiHayRed(
  pedir: () => Promise<unknown>,
  recargar: () => void,
): Promise<"recargando" | "sin_red"> {
  try {
    await pedir();
  } catch {
    return "sin_red";
  }
  recargar();
  return "recargando";
}
