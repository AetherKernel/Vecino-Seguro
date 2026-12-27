/** Por qué no hay mapa y qué hacer. Nombra la lista «Avisos»: puede estar abierta la de sismos. Si el teléfono está sin red, se dice eso y no «revisa». */
export function textoFalloMapa({ fallos, sinConexion }: { fallos: number; sinConexion: boolean }): string {
  if (sinConexion) {
    return "Parece que no hay conexión. Los avisos siguen en la lista «Avisos»; cuando vuelva la señal, toca el botón.";
  }
  return fallos > 1
    ? "Sigue sin cargar. Los avisos están en la lista «Avisos». Si tienes conexión, recarga la página."
    : "Los avisos siguen en la lista «Avisos». Revisa tu conexión y vuelve a intentar.";
}

/**
 * Qué decir si el enlace pide un aviso que no está. No se dice cuál de las causas fue: que un aviso esté en
 * revisión no se cuenta a los demás (ADR-108). Sin red compartida, los avisos no salen del teléfono que los guardó.
 */
export function textoAvisoPerdido(modoApi: boolean): string {
  return modoApi
    ? "Puede que lo hayan borrado, que ya no se muestre o que tenga más de 30 días. Aquí están los demás."
    : "Por ahora cada aviso se guarda solo en el teléfono donde se hizo: si te mandaron este enlace, ábrelo ahí.";
}

/**
 * Qué decir cuando la lista del mapa queda vacía. Que un filtro no deje ver nada no es lo mismo
 * que no tener avisos, y dónde viven los avisos depende del modo de registro.
 */
export function textoSinAvisos(estado: {
  hayAvisos: boolean;
  conCategoria: boolean;
  conPeriodo: boolean;
  modoApi: boolean;
  /** Los sismos del IGP no existen en esta versión de la app. */
  sinSismos: boolean;
}): string {
  if (estado.hayAvisos) {
    if (estado.conCategoria && estado.conPeriodo) {
      return "No hay avisos de esta categoría en ese periodo. Prueba con «Todo» y «Siempre».";
    }
    if (estado.conPeriodo) return "No hay avisos en ese periodo. Prueba con «Siempre».";
    return "No hay avisos de esta categoría todavía.";
  }
  if (estado.modoApi) return "Todavía no hay avisos de vecinos.";
  const queVes = estado.sinSismos
    ? "Por ahora ves los que guardaste en este teléfono"
    : "Por ahora ves los que guardaste en este teléfono y los sismos del IGP";
  return `Todavía no hay avisos de vecinos. ${queVes}; cuando la red compartida esté activa, los de tu zona aparecerán aquí.`;
}
