/*
 * Service worker minimo de Vecino Seguro. Hace dos cosas:
 *
 * 1. Muestra las notificaciones del Circulo en el celular, donde el constructor `new Notification()`
 *    no esta permitido, y abre la app al tocarlas (ADR-112). No recibe push: la notificacion la pide
 *    la propia pagina abierta (src/lib/notificaciones.ts).
 * 2. Si falla una navegacion, muestra /sin-conexion.html con el 105, el 116 y el 106 (ADR-127). Siempre
 *    va primero a la red. Es lo unico que guarda: ni pantallas, ni /api, ni avisos, ni datos de la cuenta.
 *
 * PARA APAGAR LO SEGUNDO: pon SIN_CONEXION en false y publica. En su siguiente visita con red, cada
 * telefono deja de interceptar y borra lo guardado; las notificaciones siguen. No borres este archivo:
 * los telefonos que ya lo tienen seguirian con la version vieja.
 */

const SIN_CONEXION = true;

const PAGINA = "/sin-conexion.html";
const PREFIJO = "vecino-seguro-sin-conexion-";
/** Huella de la pagina: al cambiarla cambia este archivo, el telefono lo nota y retira la anterior. */
const HUELLA = "4f289f80e6f3";
const CACHE = PREFIJO + HUELLA;

self.addEventListener("install", (evento) => {
  self.skipWaiting();
  // Si no se puede guardar, la instalacion falla y se queda la version anterior, con su pagina.
  if (SIN_CONEXION) {
    evento.waitUntil(caches.open(CACHE).then((c) => c.add(new Request(PAGINA, { cache: "reload" }))));
  }
});

async function retirarViejas() {
  const nombres = await caches.keys();
  await Promise.all(
    nombres
      .filter((nombre) => nombre.startsWith(PREFIJO) && !(SIN_CONEXION && nombre === CACHE))
      .map((nombre) => caches.delete(nombre)),
  );
}

self.addEventListener("activate", (evento) => {
  evento.waitUntil(Promise.all([self.clients.claim(), retirarViejas()]));
});

async function paginaSinConexion(error) {
  const guardada = await (await caches.open(CACHE)).match(PAGINA);
  // Sin copia, el navegador muestra su propio error, como si esto no existiera.
  if (!guardada) throw error;
  return guardada;
}

if (SIN_CONEXION) {
  self.addEventListener("fetch", (evento) => {
    const { request } = evento;
    if (request.mode !== "navigate" || request.method !== "GET") return;
    const url = new URL(request.url);
    // El inicio de sesion tambien navega por /api/auth: eso no se toca.
    if (url.origin !== self.location.origin || /^\/api(\/|$)/.test(url.pathname)) return;
    evento.respondWith(fetch(request).catch(paginaSinConexion));
  });
}

self.addEventListener("notificationclick", (evento) => {
  evento.notification.close();
  const datos = evento.notification.data;
  const ruta = datos && typeof datos.url === "string" && datos.url.startsWith("/") ? datos.url : "/circulo";
  const destino = new URL(ruta, self.location.origin).href;

  evento.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(async (ventanas) => {
      for (const ventana of ventanas) {
        if (new URL(ventana.url).origin !== self.location.origin) continue;
        try {
          await ventana.focus();
          if (ventana.url !== destino && "navigate" in ventana) await ventana.navigate(destino);
          return;
        } catch {
          // Si esta ventana no se puede usar, se abre una nueva.
        }
      }
      await self.clients.openWindow(destino);
    }),
  );
});
