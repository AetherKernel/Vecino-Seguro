import type { MetadataRoute } from "next";
import { CONFIG } from "@/lib/config";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Vecino Seguro",
    short_name: "Vecino Seguro",
    description:
      `Red vecinal de Lima y Callao: avisa lo que ves, ${CONFIG.haySismos ? "mira los sismos del IGP, " : ""}encuentra hospitales cerca y cuida a tu familia, sin dar tu nombre.`,
    lang: "es-PE",
    // `id` estable: si cambia, Android trata la PWA como una app distinta y se duplica.
    id: "/",
    start_url: "/",
    scope: "/",
    categories: ["safety", "social", "utilities"],
    display: "standalone",
    orientation: "portrait",
    background_color: "#0f1729",
    theme_color: "#0f1729",
    icons: [
      {
        src: "/icono.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
      // PNG para Android y la TWA (ADR-110). El «maskable» lleva el dibujo más chico, para que
      // ningún recorte (círculo, gota) lo toque.
      { src: "/icono-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icono-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icono-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
