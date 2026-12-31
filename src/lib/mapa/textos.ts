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
 * Con `completaDesde`, la lista llegó recortada (ADR-170): puede seguir publicado, así que no se dice que ya no está.
 */
export function textoAvisoPerdido(
  modoApi: boolean,
  completaDesde: number | null | undefined,
): { titulo: string; texto: string } {
  if (modoApi && typeof completaDesde === "number") {
    return {
      titulo: "No pudimos mostrar este aviso",
      texto: "Hay muchos avisos y aquí salen los más nuevos. Puede ser uno anterior, o que ya no esté.",
    };
  }
  return {
    titulo: "Este aviso ya no está en el mapa",
    texto: modoApi
      ? "Puede que lo hayan borrado, que ya no se muestre o que tenga más de 30 días. Aquí están los demás."
      : "Por ahora cada aviso se guarda solo en el teléfono donde se hizo: si te mandaron este enlace, ábrelo ahí.",
  };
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
    // La fecha más amplia que se ofrece (`rangosDeFecha`).
    const amplia = estado.modoApi ? "«30 días»" : "«Siempre»";
    if (estado.conCategoria && estado.conPeriodo) {
      return `No hay avisos de esta categoría en ese periodo. Prueba con «Todo» y ${amplia}.`;
    }
    if (estado.conPeriodo) return `No hay avisos en ese periodo. Prueba con ${amplia}.`;
    return "No hay avisos de esta categoría todavía.";
  }
  if (estado.modoApi) return "Todavía no hay avisos de vecinos.";
  const queVes = estado.sinSismos
    ? "Por ahora ves los que guardaste en este teléfono"
    : "Por ahora ves los que guardaste en este teléfono y los sismos del IGP";
  return `Todavía no hay avisos de vecinos. ${queVes}; cuando la red compartida esté activa, los de tu zona aparecerán aquí.`;
}

/**
 * Lo que se le dice al lector de pantalla cuando la persona cambia la lista. Lleva el tipo y la fecha: con el mismo
 * número en dos filtros seguidos, el segundo no se anunciaría.
 */
export function textoDeCambio(
  cuantos: number,
  { lista, tipo, periodo }: { lista: "avisos" | "sismos"; tipo?: string; periodo?: string },
): string {
  if (lista === "sismos") return cuantos === 1 ? "1 sismo del IGP" : `${cuantos} sismos del IGP`;
  return [cuantos === 1 ? "1 aviso" : `${cuantos} avisos`, tipo, periodo].filter(Boolean).join(", ");
}
