import type { NextConfig } from "next";
import { origenMapaBase } from "./scripts/mapa-origen.mjs";

/**
 * Servidor del mapa base (ADR-119): una sola variable publica, la misma que lee la app.
 * Solo se acepta un origen https limpio; si no, OpenFreeMap.
 */
const ORIGEN_MAPA = origenMapaBase(process.env.NEXT_PUBLIC_MAPA_BASE);

/**
 * Configuracion minima y explicita: Vercel detecta Next.js y despliega sin ajustes extra.
 * No se agregan plugins ni transformaciones ocultas — todo lo que corre esta a la vista.
 *
 * Las cabeceras van AQUI y no en vercel.json a proposito: headers() de next.config aplica
 * tambien en `next start`, asi que la politica se puede probar en local antes de desplegar.
 * En vercel.json solo se verian en produccion, que es el peor momento para descubrir que
 * una directiva rompe el mapa.
 */

/**
 * Content-Security-Policy.
 *
 * Cada directiva de abajo esta puesta contra una necesidad real y verificada de la app.
 * SI QUITAS UNA, ALGO DEJA DE FUNCIONAR:
 *
 * - script-src 'unsafe-inline'  -> Next serializa el payload RSC en <script> inline
 *   (self.__next_f.push). Sin esto no hay hidratacion y el mapa nunca se monta.
 *   Se podria eliminar con nonces, pero eso exige un middleware que volveria dinamicas
 *   las 5 rutas hoy estaticas. Sinceridad para el pitch: con 'unsafe-inline' esta CSP
 *   no es una defensa anti-XSS; lo que si aporta es object-src 'none', base-uri 'self'
 *   y form-action 'self'.
 * - style-src 'unsafe-inline'   -> los marcadores del mapa se pintan con un atributo
 *   style inline (MapaLeaflet.tsx) y varias tarjetas colorean por categoria igual.
 * - img-src blob:               -> URL.createObjectURL para la vista previa de la foto.
 * - img-src data:               -> miniaturas generadas con canvas.toDataURL.
 * - tile.openstreetmap.org      -> teselas del mapa de respaldo (Leaflet, sin WebGL2).
 * - ORIGEN_MAPA                 -> mapa base vectorial (MapLibre): estilo, teselas, sprites y
 *   tipografias salen del mismo origen (por defecto tiles.openfreemap.org), por connect-src
 *   y img-src. Sale de NEXT_PUBLIC_MAPA_BASE, igual que lo que lee la app.
 *
 * Los origenes de Pinata ya estan permitidos aunque todavia no se usen: cuando el equipo
 * conecte el storage real, la CSP no les va a fallar en silencio.
 * - connect-src 'self'          -> la API vive en el mismo origen: /api/... se reenvia al
 *   backend desde el servidor de Next (ver `rewrites`), asi el navegador nunca habla con
 *   otro dominio y la cookie de sesion viaja igual.
 *
 * Si conectas algo nuevo y deja de cargar: mira la consola, la CSP dice exactamente que
 * origen bloqueo, y se agrega aqui.
 */
const CSP = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  // accounts.google.com: el login redirige alli tras el POST a /api/auth/signin.
  "form-action 'self' https://accounts.google.com",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  // lh3.googleusercontent.com: foto de perfil de quien entra con Google.
  `img-src 'self' data: blob: ${ORIGEN_MAPA} https://tile.openstreetmap.org https://*.tile.openstreetmap.org https://gateway.pinata.cloud https://*.mypinata.cloud https://lh3.googleusercontent.com`,
  "font-src 'self' data:",
  // Solo el propio origen y los gateways de Pinata (preparados para el storage real).
  `connect-src 'self' ${ORIGEN_MAPA} https://api.pinata.cloud https://gateway.pinata.cloud https://*.mypinata.cloud`,
  "manifest-src 'self'",
  "worker-src 'self' blob:",
  "upgrade-insecure-requests",
].join("; ");

/**
 * Valvula de escape: si el 11 de agosto algo empieza a fallar por la CSP y no hay tiempo
 * de diagnosticarlo, se pone CSP_MODO=report-only en Vercel y se redespliega. La politica
 * pasa a solo reportar en consola sin bloquear nada.
 */
const cspSoloReporta = process.env.CSP_MODO === "report-only";

/** Direccion del backend en contenedor, sin barra final. Vacia = no hay reenvio. */
const direccionDelBackend = () => process.env.BACKEND_URL?.trim().replace(/\/+$/, "") ?? "";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Solo si hay backend o no, nunca su direccion: BACKEND_URL es de servidor y las pantallas tienen que
  // saber si ofrecen los sismos del IGP (ADR-152, src/lib/config.ts).
  env: { HAY_BACKEND: direccionDelBackend() ? "1" : "" },
  // Un dato menos que regalar sobre el stack.
  poweredByHeader: false,
  // La beta no depende de dominios de imagenes externos: la evidencia se guarda
  // como data URL en el adaptador de storage simulado (ver src/lib/storage).
  // Nada usa next/image (los iconos son archivos estaticos y la evidencia es un <img> con data URL),
  // asi que se apaga el optimizador /_next/image y su dependencia sharp: una ruta menos expuesta.
  images: { remotePatterns: [], unoptimized: true },

  /**
   * Reenvio de la API al backend en contenedor (ADR-105).
   *
   * Con BACKEND_URL (variable de SERVIDOR, sin NEXT_PUBLIC_: no viaja al navegador), toda
   * peticion a /api/... se reenvia alli EXCEPTO /api/auth/..., que sigue en Auth.js dentro
   * de Vercel. Como el navegador solo habla con este origen, la cookie de sesion llega al
   * backend igual que antes. Sin la variable no hay reenvio: /api/... responde
   * 404 y las pantallas lo dicen, salvo en Ensayo con BACKEND_EN_VERCEL=1 (ADR-124).
   *
   * Tiene que seguir siendo una lista simple: Next la revisa antes que las rutas dinamicas y por eso
   * gana a src/app/api/[...ruta].
   *
   * El lookahead negativo deja pasar /api/authors pero no /api/auth ni /api/auth/...
   */
  async rewrites() {
    const backend = direccionDelBackend();
    if (!backend) return [];
    return [
      {
        source: "/api/:ruta((?!auth(?:/|$)).*)",
        destination: `${backend}/api/:ruta`,
      },
    ];
  },

  async headers() {
    const seguras = [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      // same-origin: nada de la app habla con una ventana emergente a traves de
      // window.opener; el login de Google es una redireccion, no un popup.
      { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
      // geolocation y camara EXPLICITAMENTE permitidas en same-origin: la app las necesita
      // en el flujo de reporte. `(self)` es el valor por defecto de la spec, o sea que esto
      // no cambia el comportamiento propio; lo que hace es negarselas a cualquier iframe.
      // Nunca poner `geolocation=()`: apagaria el GPS sin siquiera mostrar el permiso.
      {
        key: "Permissions-Policy",
        value: "geolocation=(self), camera=(self), microphone=(), payment=(), usb=()",
      },
    ];

    // No se emite CSP en desarrollo: HMR usa eval y websockets, y no vale la pena
    // mantener dos politicas distintas para eso.
    if (process.env.NODE_ENV !== "production") {
      return [{ source: "/:path*", headers: seguras }];
    }

    return [
      {
        source: "/:path*",
        headers: [
          ...seguras,
          {
            key: cspSoloReporta
              ? "Content-Security-Policy-Report-Only"
              : "Content-Security-Policy",
            value: CSP,
          },
        ],
      },
    ];
  },
};

export default nextConfig;

// Nota sobre lo que deliberadamente NO se envia:
// - Cross-Origin-Embedder-Policy: require-corp rompe las teselas de OpenStreetMap.
// - X-Frame-Options / frame-ancestors: las plataformas de hackathon suelen incrustar la
//   demo en un iframe. La app no tiene sesion ni accion destructiva autenticada, asi que
//   se prioriza que el proyecto se pueda mostrar. Revisar si esto cambia.
// - Strict-Transport-Security: vercel.app ya viene con HSTS desde la plataforma. Fijarlo
//   a mano solo agrega riesgo si despues se estrena un dominio propio.
