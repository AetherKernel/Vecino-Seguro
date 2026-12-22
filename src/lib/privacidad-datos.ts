import type { ModoCadena } from "./config";

/**
 * Lo que la app hace con los datos, escrito una sola vez para que /privacidad, /acerca y
 * /borrar-cuenta no se contradigan. Cada línea sale de lo que hace el código de esta versión
 * (ver la nota de cada una); lo que dependa de cómo se configure el despliegue se pregunta
 * por `modoCadena` en vez de suponerse.
 *
 * El texto legal definitivo lo aprueba la revisión legal; esto solo afirma hechos.
 */

/** Frase que avisa de lo que no se puede borrar cuando los avisos se anclan en la cadena. */
export const AVISO_CADENA_PUBLICA =
  "Si firmas con una billetera, la huella de tu aviso, su categoría, la zona y la ubicación redondeada quedan en una red pública de pruebas (Arbitrum Sepolia). Eso no se puede borrar.";

/** Qué guarda la app y dónde. Fuente: `src/lib/storage`, `src/lib/api`, `/api/circulo`. */
export function hechosDePrivacidad(modoCadena: ModoCadena): readonly string[] {
  const lineas = [
    "Tus reportes, tu nombre de usuario inventado (alias) y tu lista del Círculo se guardan en este teléfono.",
    "Si compartes tu ubicación con tu Círculo, un sobre cifrado pasa por nuestro servidor y se borra solo en menos de 15 minutos. Nosotros no podemos leerlo.",
    "La ubicación para los hospitales cercanos se calcula en tu teléfono y no se envía a nadie. El mapa se descarga de OpenStreetMap, que ve tu dirección de internet y la zona que miras.",
    "Entrar con Google nos permite darte siempre el mismo nombre de usuario inventado y aplicar un límite de avisos por cuenta, que hoy se controla desde tu teléfono. Google nos entrega tu nombre, tu correo y tu foto al entrar; no los publicamos.",
    "Si en el resultado de un reporte tocas Serenazgo, Policía o Ambulancia, enviamos a nuestro servidor la huella del aviso, su categoría, la zona y la ubicación redondeada, sin tu nombre. Si hay un canal con una autoridad configurado se reenvía allí; si no, no llega a nadie.",
  ];
  if (modoCadena === "arbitrum") lineas.push(AVISO_CADENA_PUBLICA);
  lineas.push("Puedes borrar lo guardado en tu teléfono cuando quieras.");
  return lineas;
}

/** Quién más interviene. Fuente: `AccesoGoogle`, `vercel.json`, `MapaLeaflet`, `/api/sismos`. */
export const QUIEN_INTERVIENE = [
  "Google: te identifica cuando entras.",
  "Vercel: aloja la app, guarda registros técnicos y estadísticas de visitas, y sus servidores pueden estar fuera del Perú.",
  "OpenStreetMap: te entrega el mapa.",
  "Upstash: guarda los sobres cifrados del Círculo, si está configurado; si no, quedan en la memoria del servidor.",
  "Instituto Geofísico del Perú (IGP): los sismos se piden desde nuestro servidor, no desde tu teléfono.",
] as const;

/** Resumen para «Acerca de»: lo que cuida la app y lo que no puede prometer. */
export function privacidadResumida(modoCadena: ModoCadena): readonly string[] {
  const lineas = [
    "Cuando la red compartida esté activa, tus vecinos verán solo tu nombre de usuario inventado (por ejemplo, vecino-4821), no tu nombre ni tu correo.",
    "Guardamos tu ubicación redondeada: queda a menos de 10 metros de donde estabas. Si reportas desde tu casa, se ve tu casa.",
    "La ubicación para los hospitales cercanos se calcula en tu teléfono y no se envía. El mapa se descarga de OpenStreetMap, que ve tu dirección de internet y la zona que miras.",
    "Las fotos se guardan sin los datos ocultos de la cámara (modelo del teléfono, GPS). Aun así pueden mostrar caras, placas y fachadas: cuida lo que fotografías.",
  ];
  if (modoCadena === "arbitrum") lineas.push(AVISO_CADENA_PUBLICA);
  lineas.push("Puedes borrar todo lo guardado en tu teléfono cuando quieras.");
  return lineas;
}

/** Lo que «Borrar mis datos» no alcanza. Fuente: `datos-locales.ts`. */
export function loQueNoSeBorra(modoCadena: ModoCadena): readonly string[] {
  const lineas = [
    "Tu cuenta de Google y el permiso que le diste a Vecino Seguro: para quitarlo, entra a la configuración de tu cuenta de Google.",
    "Lo que otra persona ya vio o guardó en su teléfono.",
    "Los permisos del navegador (ubicación, notificaciones) y la copia de la app instalada: se quitan desde los ajustes del navegador o desinstalándola.",
    "Los registros técnicos y las estadísticas de visitas del alojamiento (Vercel), que pueden incluir tu dirección de internet.",
  ];
  if (modoCadena === "arbitrum") lineas.push(AVISO_CADENA_PUBLICA);
  return lineas;
}

/** Hechos que ya se pueden afirmar en los términos, sin esperar el texto legal. */
export const HECHOS_TERMINOS = [
  "Esta app todavía no avisa a la policía ni al serenazgo por ti. Si es urgente, llama al 105, 116 o 106.",
  "No somos una institución del Estado ni reemplazamos a la policía o al serenazgo.",
  "Es una versión de prueba: puede fallar o cambiar sin aviso.",
  "Los hospitales vienen de RENIPRESS (SUSALUD, licencia ODC-By) y de OpenStreetMap (licencia ODbL).",
] as const;
