import { HOSPITALES } from "@/lib/hospitales";

/**
 * Lo que la app hace con los datos, escrito una sola vez para que /privacidad, /terminos y
 * /borrar-cuenta no se contradigan entre si ni con el codigo. Cada linea cuenta lo que hace
 * ESTA version en cada modo de registro: `modoApi` es `CONFIG.modoRegistro === "api"`
 * (los avisos van al servidor) y, sin el, los avisos se quedan en el telefono.
 *
 * Son hechos, no texto legal: el texto definitivo lo aprueba la revision legal (ADR-108) y
 * las dos paginas siguen marcadas como borrador hasta entonces.
 */

/**
 * Lo que la version anterior ya envio y esta no puede borrar. Hay que decirlo: quien la uso
 * no deberia enterarse de que no se puede borrar justo cuando intenta borrarlo.
 */
export const LO_ANTERIOR_A_ESTA_VERSION = [
  "Antes de esta versión, quien activó su firma digital o usó una billetera enviaba a una red pública de pruebas (Arbitrum Sepolia) la huella de su aviso, su categoría, la zona y la ubicación redondeada. Ya no lo hacemos, pero lo que se envió sigue ahí y no se puede borrar.",
  "Antes de esta versión, los botones Serenazgo, Policía y Ambulancia enviaban a nuestro servidor la huella del aviso, su categoría, la zona, la ubicación y, si había foto, su código, sin tu nombre. Ya no existen; lo enviado antes quedó en los registros del servidor y, si había un servicio externo conectado, también ahí.",
] as const;

/** Que guarda la app y donde. Fuente: `src/lib/storage`, `src/lib/geo.ts`, `backend/migrations`. */
export function hechosDePrivacidad(modoApi: boolean): readonly string[] {
  return [
    "Tu nombre y tu correo no se publican: los demás ven solo tu nombre de usuario inventado (alias).",
    modoApi
      ? "Tus avisos, tus confirmaciones y las denuncias que hagas se guardan en nuestro servidor con tu alias, sin tu nombre ni tu correo. Puedes borrarlos desde «Borrar mi cuenta». También guardamos qué versión de los términos aceptaste y tus dos casillas opcionales (notificaciones y novedades por correo)."
      : "Tus reportes y tu alias se guardan en este teléfono; no llegan a un servidor nuestro. Puedes borrarlos cuando quieras.",
    "La app redondea la ubicación de un aviso a unos 100 m antes de guardarla: se ve tu manzana, no tu casa. Los avisos guardados antes de esta versión pueden tener la ubicación a unos 11 m; puedes borrarlos.",
    "La foto se comprime y pierde sus datos ocultos (como el GPS) antes de guardarse. Aun así puede mostrar caras, placas y fachadas: cuida lo que fotografías.",
    "Tu lista del Círculo y sus teléfonos se guardan solo en este teléfono. Si compartes tu ubicación exacta con tu Círculo (ahí no se redondea, a diferencia de los avisos), un mensaje cifrado pasa por nuestro servidor: nosotros no podemos leerlo, en menos de 15 minutos deja de entregarse y se elimina en la siguiente limpieza del servidor. El registro del vínculo (un código, sin nombres ni ubicación) se elimina del mismo modo tras 30 días sin actividad.",
    "La ubicación para los hospitales cercanos se calcula en tu teléfono y no se envía. El mapa base lo sirve un tercero (OpenFreeMap; en navegadores sin WebGL2, OpenStreetMap), que ve la zona que miras y tu dirección IP; no recibe tus avisos.",
    "Entrar con Google nos da tu nombre, tu correo y tu foto. Se guardan cifrados en una cookie de tu dispositivo y no se publican.",
    "La app no envía tus avisos a la policía, al serenazgo ni a ninguna autoridad. Si es urgente, llama al 105, 116 o 106.",
  ];
}

/** Quien mas interviene. Fuente: `AccesoGoogle`, `layout.tsx`, `MapaMapLibre`, `backend/`. */
export function quienInterviene(modoApi: boolean): readonly string[] {
  return [
    "Google: te identifica cuando entras.",
    "Vercel: aloja la app, guarda registros técnicos y estadísticas de visitas, y sus servidores pueden estar fuera del Perú.",
    "OpenFreeMap y OpenStreetMap: te entregan el mapa.",
    ...(modoApi
      ? [
          "Nuestro servidor y su base de datos (Postgres): guardan los avisos, las confirmaciones, las denuncias y los mensajes cifrados del Círculo.",
          "Instituto Geofísico del Perú (IGP): los sismos se piden desde nuestro servidor, no desde tu teléfono.",
        ]
      : []),
  ];
}

/**
 * Lo que dice la confirmación de «Borrar mi cuenta» antes del último toque. Según el modo: sin
 * backend no hay nada en un servidor, y en los dos nombra lo que se borra del teléfono (V2-031, V2-126).
 */
export function textoConfirmarBorrado(modoApi: boolean): string {
  return modoApi
    ? "Se borran tus avisos, tus confirmaciones, las denuncias que hiciste sobre avisos de otros y lo que aceptaste; y de este teléfono, tu Círculo, tu alias, tu distrito, los estilos que creaste y lo demás que la app recuerda. No se pueden recuperar. Tu cuenta de Google no se toca."
    : "Se borran tus avisos, tus confirmaciones, tu Círculo, tu alias, tu distrito, los estilos que creaste y lo demás que la app recuerda en este teléfono. No se pueden recuperar. Tu cuenta de Google no se toca.";
}

/**
 * Lo que dice la confirmación de «Borrar solo lo de este teléfono», sin sesión: no se sabe de quién
 * es cada cosa, así que también se va lo de otras personas que lo usaron.
 */
export function textoConfirmarBorradoTelefono(modoApi: boolean): string {
  return `Se borra todo lo que la app guardó en este teléfono, también si lo usó otra persona: los avisos guardados aquí, el Círculo, el alias, el distrito, los estilos creados y lo demás que recuerda. No se puede recuperar.${
    modoApi
      ? " Los avisos que están en nuestro servidor siguen ahí: para borrarlos, entra con Google."
      : ""
  }`;
}

/**
 * El mensaje final (V2-126). «cuenta»: solo se llega si el borrado respondió que sí, así que con backend
 * los avisos ya no están en el servidor. «telefono»: ahí no se tocó nada.
 */
export function textoBorradoListo(que: "cuenta" | "telefono", modoApi: boolean): string {
  if (que === "cuenta") {
    return modoApi
      ? "Listo: borramos tus avisos y tus datos de nuestro servidor, y lo de este teléfono."
      : "Listo: borramos tus avisos y tus datos de este teléfono.";
  }
  return `Listo: borramos solo lo de este teléfono.${
    modoApi ? " Tus avisos del servidor siguen ahí: para borrarlos, entra con Google." : ""
  }`;
}

/** Lo que «Borrar mi cuenta» no alcanza. Fuente: `datos-locales.ts`, `backend/migrations`. */
export function loQueNoSeBorra(modoApi: boolean): readonly string[] {
  return [
    ...(modoApi
      ? [
          "Del registro compartido solo queda un código (una huella) que ya no se puede asociar a nadie.",
        ]
      : []),
    "Tu cuenta de Google y el permiso que le diste a Vecino Seguro: para quitarlo, entra a la configuración de tu cuenta de Google.",
    "Lo que otra persona ya vio o guardó en su teléfono.",
    "Si otra cuenta usó la app en este teléfono, su Círculo y los avisos que guardó aquí se quedan, igual que los contactos de antes que dijiste que no eran tuyos. Para quitarlos, cierra la sesión, vuelve a esta página y toca «Borrar solo lo de este teléfono».",
    "Los permisos del navegador (ubicación, notificaciones) y la copia de la app instalada: se quitan desde los ajustes del navegador o desinstalándola.",
    "Los registros técnicos y las estadísticas de visitas del alojamiento (Vercel), que pueden incluir tu dirección de internet.",
    ...LO_ANTERIOR_A_ESTA_VERSION,
  ];
}

/** Hechos que ya se pueden afirmar en los terminos, sin esperar el texto legal. */
export function hechosTerminos(): readonly string[] {
  const fuentes = HOSPITALES.fuentes.map((f) => `${f.nombre}, licencia ${f.licencia}`).join(" y ");
  return [
    "Esta app todavía no avisa a la policía ni al serenazgo por ti. Si es urgente, llama al 105, 116 o 106.",
    "No somos una institución del Estado ni reemplazamos a la policía o al serenazgo.",
    "Es una versión de prueba: puede fallar o cambiar sin aviso.",
    `Los hospitales vienen de ${fuentes}. El horario puede estar desactualizado o incompleto.`,
  ];
}
