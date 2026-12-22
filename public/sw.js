/*
 * Service worker minimo de Vecino Seguro (ADR-112).
 *
 * Solo sirve para mostrar notificaciones del Circulo en el celular, donde el constructor
 * `new Notification()` no esta permitido, y para abrir la app al tocarlas. No guarda
 * nada en cache, no intercepta peticiones y no recibe push: la notificacion la pide la
 * propia pagina abierta (src/lib/notificaciones.ts).
 */

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (evento) => {
  evento.waitUntil(self.clients.claim());
});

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
