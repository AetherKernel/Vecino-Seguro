"use client";

import { useEffect } from "react";
import { RUTA_SERVICE_WORKER } from "@/lib/notificaciones";

/**
 * Instala `public/sw.js` al abrir la app para que, si después falla una navegación, se vean el 105, el
 * 116 y el 106 en vez del error del navegador (ADR-127). Espera a que la página termine de cargar. Si
 * no se puede instalar, la app sigue igual.
 */
export function RegistroSinConexion() {
  useEffect(() => {
    // En desarrollo no: un service worker entre `next dev` y el navegador solo confunde.
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    const registrar = () => {
      navigator.serviceWorker.register(RUTA_SERVICE_WORKER).catch(() => undefined);
    };
    if (document.readyState === "complete") {
      registrar();
      return;
    }
    window.addEventListener("load", registrar, { once: true });
    return () => window.removeEventListener("load", registrar);
  }, []);
  return null;
}
