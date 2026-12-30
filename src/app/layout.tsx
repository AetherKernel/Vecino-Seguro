import type { Metadata, Viewport } from "next";
import "./globals.css";
import { CLASES_DE_LETRA } from "./letras";
import { PuertaAcceso } from "@/components/acceso/PuertaAcceso";
import { RegistroSinConexion } from "@/components/emergencia/RegistroSinConexion";
import { ArribaAlAceptar } from "@/components/consentimiento/ArribaAlAceptar";
import { PuertaConsentimiento } from "@/components/consentimiento/PuertaConsentimiento";
import { AdelantarMapa } from "@/components/mapa/AdelantarMapa";
import { BarraPestanas } from "@/components/navegacion/BarraPestanas";
import { PieLegal } from "@/components/navegacion/PieLegal";
import { ProveedorMovimiento } from "@/components/movimiento/ProveedorMovimiento";
import { AvisoVotacion } from "@/components/promocion/AvisoVotacion";
import { RedesSociales } from "@/components/promocion/RedesSociales";
import { AppProvider } from "@/components/proveedores/AppProvider";
import { Estadisticas } from "@/components/proveedores/Estadisticas";
import { ProveedorEstilo } from "@/components/proveedores/EstiloProvider";
import { CirculoProvider } from "@/components/proveedores/CirculoProvider";
import { SesionProvider } from "@/components/proveedores/SesionProvider";
import { UbicacionProvider } from "@/components/proveedores/UbicacionProvider";
import { googleConfigurado } from "@/lib/auth/config";
import { CONFIG } from "@/lib/config";
import { urlBase } from "@/lib/url-base";

const DESCRIPCION =
  `Reporta lo que pasa en tu cuadra en tres toques, sin dar tu nombre. ${CONFIG.haySismos ? "Mira los sismos del IGP, encuentra" : "Encuentra"} hospitales cerca, cuida a tu familia y llama al 105, 116 o 106 en una emergencia.`;

export const metadata: Metadata = {
  // Sin metadataBase, Next resuelve la imagen de Open Graph contra localhost y el
  // enlace compartido por WhatsApp sale sin tarjeta. urlBase() la deduce de Vercel.
  metadataBase: urlBase(),
  title: {
    default: "Vecino Seguro — red vecinal de avisos",
    template: "%s · Vecino Seguro",
  },
  description: DESCRIPCION,
  applicationName: "Vecino Seguro",
  manifest: "/manifest.webmanifest",
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    locale: "es_PE",
    siteName: "Vecino Seguro",
    title: "Vecino Seguro — red vecinal de avisos",
    description: DESCRIPCION,
    url: "/",
  },
  twitter: {
    card: "summary_large_image",
    title: "Vecino Seguro — red vecinal de avisos",
    description: DESCRIPCION,
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Vecino Seguro",
  },
};

export const viewport: Viewport = {
  themeColor: "#0f1729",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // suppressHydrationWarning: public/aplicar-estilo.js escribe el estilo elegido (variables
    // y data-esquema) sobre <html> antes de que React hidrate; sin esto React lo marcaria.
    <html lang="es" className={CLASES_DE_LETRA} suppressHydrationWarning>
      <head>
        {/* Antes de pintar y sin parpadeo; archivo propio servido desde 'self' (no en linea). */}
        {/* eslint-disable-next-line @next/next/no-sync-scripts */}
        <script src="/aplicar-estilo.js" />
      </head>
      <body className="min-h-dvh bg-fondo text-texto antialiased">
        {/* Con teclado, salta la barra lateral y va directo al contenido (V1-031). */}
        <a
          href="#contenido"
          className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[200] focus:rounded-xl focus:bg-marca focus:px-4 focus:py-3 focus:text-sm focus:font-semibold focus:text-sobre-marca"
        >
          Saltar al contenido
        </a>
        {/* Motion (ADR-143): lo pesado se descarga despues, y nunca si se pidio menos movimiento. */}
        <ProveedorMovimiento>
          {/* El layout es server component: aqui se decide si hay login sin exponer credenciales. */}
          <ProveedorEstilo>
            <SesionProvider googleDisponible={googleConfigurado()}>
              {/* Fuera de la sesion a proposito: la ubicacion no depende de tener cuenta. */}
              <UbicacionProvider>
                <AppProvider>
                  {/* El circulo necesita los reportes, por eso va dentro de AppProvider. */}
                  <CirculoProvider>
                    {/* Sin sesion no se pinta nada de la app: la puerta va primero (ADR-027). */}
                    {/* Con sesion y sin aceptar la version vigente, van las casillas (ADR-108). */}
                    <PuertaConsentimiento>
                      <PuertaAcceso>
                        {/*
                        lateral:pl-60 deja sitio a la barra lateral de escritorio; en movil la barra
                        va abajo y ese hueco no existe. La columna de lectura se ensancha un
                        poco en pantallas grandes, pero no tanto como para que las lineas de
                        texto se vuelvan incomodas. Una pantalla con data-pantalla-ancha (el mapa)
                        usa todo el ancho desde 1024 y pone ella misma el pie.
                        overflow-x-clip: lo que entra de lado asoma unos píxeles; sin recortar, el
                        teléfono agranda la pantalla y la barra de abajo se corre con ella.
                      */}
                        <div className="overflow-x-clip lateral:pl-60">
                          <div className="group/columna mx-auto flex min-h-dvh max-w-lg flex-col md:max-w-2xl lg:has-[[data-pantalla-ancha]]:max-w-none apaisado:has-[[data-pantalla-ancha]]:max-w-none apaisado:has-[[data-pantalla-ancha]]:pl-[calc(76px_+_env(safe-area-inset-left,0px))]">
                            <main id="contenido" tabIndex={-1} className="flex-1 espacio-barra outline-none lateral:pb-10 lg:has-[[data-pantalla-ancha]]:pb-0! apaisado:has-[[data-pantalla-ancha]]:pb-0!">
                              {children}
                            </main>
                            {/*
                            Redes del proyecto al pie de cada pagina (ADR-055). El -mt-10
                            recupera parte del colchon que main deja para la barra movil;
                            espacio-barra le da al pie su propia holgura sobre esa barra.
                          */}
                            <footer className="espacio-barra -mt-10 px-4 lateral:mt-0 lateral:pb-8 lg:group-has-[[data-pantalla-ancha]]/columna:hidden apaisado:group-has-[[data-pantalla-ancha]]/columna:hidden">
                              <RedesSociales conTitulo />
                              <PieLegal />
                            </footer>
                          </div>
                        </div>
                        <BarraPestanas />
                        <AdelantarMapa />
                        {/* Campania de votos del hackathon: se apaga solo el 13 de agosto (ADR-055). */}
                        <AvisoVotacion />
                      </PuertaAcceso>
                    </PuertaConsentimiento>
                    <ArribaAlAceptar />
                  </CirculoProvider>
                </AppProvider>
              </UbicacionProvider>
            </SesionProvider>
          </ProveedorEstilo>
        </ProveedorMovimiento>
        {/* Guarda la pagina con el 105, el 116 y el 106 para cuando falle una navegacion (ADR-127). */}
        <RegistroSinConexion />
        <Estadisticas />
      </body>
    </html>
  );
}
