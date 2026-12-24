import type { MetadataRoute } from "next";
import { urlBase } from "@/lib/url-base";
import { ARQUITECTURA } from "@/lib/arquitectura";

// Solo van las pantallas que se pueden ver sin entrar: /circulo, /reportar y /cuenta piden
// sesión (ADR-102) y /arquitectura es interna y no se enlaza (V1-014, V1-027). /landing entra
// con prioridad alta: es la URL que se comparte con quien llega en frío (ADR-037).
const RUTAS = [
  "/",
  "/landing",
  "/mapa",
  "/acerca",
  "/privacidad",
  "/terminos",
] as const;

const PRIORIDAD: Record<string, number> = { "/": 1, "/landing": 0.9 };

export default function sitemap(): MetadataRoute.Sitemap {
  const base = urlBase();
  // Fecha de la ultima actualizacion declarada de la arquitectura: es el dato de
  // cambio real del proyecto, no un Date.now() que ensucia el diff en cada build.
  const modificado = new Date(ARQUITECTURA.meta.actualizado);

  return RUTAS.map((ruta) => ({
    url: new URL(ruta, base).toString(),
    lastModified: modificado,
    changeFrequency: "daily",
    priority: PRIORIDAD[ruta] ?? 0.7,
  }));
}
