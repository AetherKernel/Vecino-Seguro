/**
 * Lo que la app hace con los datos, escrito una sola vez para que /privacidad, /acerca y
 * /borrar-cuenta no se contradigan. Cada línea sale de lo que hace el código de esta versión
 * (ver la nota de cada una).
 *
 * El texto legal definitivo lo aprueba la revisión legal; esto solo afirma hechos.
 *
 * Desde ADR-114, ADR-115 y ADR-116 (2026-12-22) esta versión no ancla en la cadena pública,
 * redondea la ubicación a ~110 m y no envía avisos a ninguna autoridad. Lo que se envió antes
 * ya no se puede borrar y se dice aparte (`LO_ANTERIOR_A_ESTA_VERSION`), sin fecha fija: la
 * versión anterior sigue en producción hasta que esta se fusione.
 */

/** Lo que quedó fuera de la app antes de esta versión: no se puede borrar y hay que decirlo. */
export const LO_ANTERIOR_A_ESTA_VERSION = [
  "Antes de esta versión, quien activó su firma digital o usó una billetera enviaba a una red pública de pruebas (Arbitrum Sepolia) la huella de su aviso, su categoría, la zona y la ubicación redondeada. Ya no lo hacemos, pero lo que se envió sigue ahí y no se puede borrar.",
  "Antes de esta versión, los botones Serenazgo, Policía y Ambulancia enviaban a nuestro servidor la huella del aviso, su categoría, la zona, la ubicación y, si había foto, su código, sin tu nombre. Ya no existen; lo enviado antes quedó en los registros del servidor y, si había un servicio externo conectado, también ahí.",
] as const;

/** Qué guarda la app y dónde. Fuente: `src/lib/storage`, `src/lib/geo.ts`, `/api/circulo`. */
export const HECHOS_DE_PRIVACIDAD = [
  "Tus reportes, tu nombre de usuario inventado (alias) y tu lista del Círculo se guardan en este teléfono.",
  "Al reportar guardamos tu ubicación redondeada a unos 100 m: se ve tu manzana, no tu casa. Los avisos guardados antes de esta versión tienen la ubicación a unos 11 m; puedes borrarlos.",
  "Si compartes tu ubicación exacta con tu Círculo (ahí no se redondea, a diferencia de los avisos), un mensaje cifrado pasa por nuestro servidor y se borra solo en menos de 15 minutos. Nosotros no podemos leerlo.",
  "La ubicación para los hospitales cercanos se calcula en tu teléfono y no se envía a nadie. El mapa se descarga de OpenStreetMap, que ve tu dirección de internet y la zona que miras.",
  "Entrar con Google nos permite darte siempre el mismo nombre de usuario inventado y aplicar un límite de avisos por cuenta, que hoy se controla desde tu teléfono. Google nos entrega tu nombre, tu correo y tu foto al entrar; no los publicamos.",
  "La app no envía tus avisos a la policía, al serenazgo ni a ninguna autoridad. Si es urgente, llama al 105, 116 o 106.",
  "Puedes borrar lo guardado en tu teléfono cuando quieras.",
] as const;

/** Quién más interviene. Fuente: `AccesoGoogle`, `vercel.json`, `MapaLeaflet`, `/api/sismos`. */
export const QUIEN_INTERVIENE = [
  "Google: te identifica cuando entras.",
  "Vercel: aloja la app, guarda registros técnicos y estadísticas de visitas, y sus servidores pueden estar fuera del Perú.",
  "OpenStreetMap: te entrega el mapa.",
  "Upstash: guarda los mensajes cifrados del Círculo, si está configurado; si no, quedan en la memoria del servidor.",
  "Instituto Geofísico del Perú (IGP): los sismos se piden desde nuestro servidor, no desde tu teléfono.",
] as const;

/** Resumen para «Acerca de»: lo que cuida la app y lo que no puede prometer. */
export const PRIVACIDAD_RESUMIDA = [
  "Cuando la red compartida esté activa, tus vecinos verán solo tu nombre de usuario inventado (por ejemplo, vecino-4821), no tu nombre ni tu correo.",
  "La ubicación de un aviso se guarda redondeada a unos 100 m: se ve tu manzana, no tu casa. Con tu Círculo compartes la exacta, cifrada.",
  "La ubicación para los hospitales cercanos se calcula en tu teléfono y no se envía. El mapa se descarga de OpenStreetMap, que ve tu dirección de internet y la zona que miras.",
  "Las fotos se guardan sin los datos ocultos de la cámara (modelo del teléfono, GPS). Aun así pueden mostrar caras, placas y fachadas: cuida lo que fotografías.",
  "Puedes borrar todo lo guardado en tu teléfono cuando quieras.",
] as const;

/** Lo que «Borrar mis datos» no alcanza. Fuente: `datos-locales.ts`. */
export const LO_QUE_NO_SE_BORRA = [
  "Tu cuenta de Google y el permiso que le diste a Vecino Seguro: para quitarlo, entra a la configuración de tu cuenta de Google.",
  "Lo que otra persona ya vio o guardó en su teléfono.",
  "Los permisos del navegador (ubicación, notificaciones) y la copia de la app instalada: se quitan desde los ajustes del navegador o desinstalándola.",
  "Los registros técnicos y las estadísticas de visitas del alojamiento (Vercel), que pueden incluir tu dirección de internet.",
  ...LO_ANTERIOR_A_ESTA_VERSION,
] as const;

/** Hechos que ya se pueden afirmar en los términos, sin esperar el texto legal. */
export const HECHOS_TERMINOS = [
  "Esta app todavía no avisa a la policía ni al serenazgo por ti. Si es urgente, llama al 105, 116 o 106.",
  "No somos una institución del Estado ni reemplazamos a la policía o al serenazgo.",
  "Es una versión de prueba: puede fallar o cambiar sin aviso.",
  "Los hospitales vienen de RENIPRESS (SUSALUD, licencia ODC-By) y de OpenStreetMap (licencia ODbL).",
] as const;
