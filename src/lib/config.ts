/**
 * Configuracion leida del entorno. Un solo lugar donde `process.env` aparece.
 *
 * La beta arranca sin ninguna variable definida: el registro de reportes queda en modo
 * simulado, en el dispositivo.
 *
 * Para compartir reportes entre telefonos hacen falta DOS cosas: un backend desplegado
 * (`BACKEND_URL` en el servidor de Vercel, ver next.config.ts; en Ensayo, `BACKEND_EN_VERCEL=1`,
 * ADR-124) y
 * NEXT_PUBLIC_REGISTRO_MODO=api seguido de un redeploy. Solo con la variable y sin
 * backend, las pantallas lo dicen en vez de romperse.
 *
 * Recordar: las NEXT_PUBLIC_* se incrustan en el bundle durante el BUILD. Cambiarlas
 * en el panel de Vercel no afecta a un deploy ya publicado; hay que redesplegar.
 */

export type ModoRegistro = "api" | "simulado";

function leerModoRegistro(): ModoRegistro {
  return process.env.NEXT_PUBLIC_REGISTRO_MODO === "api" ? "api" : "simulado";
}

/**
 * Datos de demostracion: reportes sembrados de Lima y contactos del circulo (ADR-040).
 *
 * APAGADOS por defecto. Se encienden con NEXT_PUBLIC_DATOS_DEMO=1, y solo entonces la
 * app arranca con la red poblada. Con una prueba real entre varias cuentas de Google,
 * los sembrados estorban: no se distingue lo que reporto una persona de lo que ya venia
 * puesto, y las cifras de la landing mienten sobre cuanta actividad hay de verdad.
 *
 * Para el ensayo del pitch conviene volver a encenderlos: un mapa vacio delante del
 * jurado cuenta peor la historia que uno con doce reportes en los distritos que
 * docs/PROYECTO.md identifica con menor cobertura.
 */
function leerDatosDemo(): boolean {
  return process.env.NEXT_PUBLIC_DATOS_DEMO === "1";
}

/**
 * Los sismos del IGP llegan por el backend (/api/sismos): sin él, ningún texto los promete. No dependen de
 * que los avisos se compartan: con BACKEND_URL y el registro en «simulado» también hay sismos (ADR-152).
 * HAY_BACKEND la fija next.config.ts al construir. En Ensayo no hay BACKEND_URL y lo dice el modo «api».
 */
const hayBackend = process.env.HAY_BACKEND === "1" || leerModoRegistro() === "api";

export const CONFIG = {
  haySismos: hayBackend,
  version: "0.1.0-beta.2",
  modoRegistro: leerModoRegistro(),
  datosDemo: leerDatosDemo(),
  ipfsGateway: process.env.NEXT_PUBLIC_IPFS_GATEWAY ?? "https://gateway.pinata.cloud/ipfs/",
} as const;
