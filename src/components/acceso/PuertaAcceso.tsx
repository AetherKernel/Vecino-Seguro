"use client";

import { signIn, useSession } from "next-auth/react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { ErrorDeAcceso } from "./EntrarParaSeguir";
import { useGoogleDisponible } from "@/components/proveedores/SesionProvider";
import { LlamadaUrgente } from "@/components/emergencia/LlamadaUrgente";
import { BotonEnlace } from "@/components/ui/BotonEnlace";
import { Icono } from "@/components/ui/Icono";
import { SimboloMarca } from "@/components/ui/SimboloMarca";
import { LogoGoogle } from "@/components/ui/LogoGoogle";
import { rutaRequiereSesion } from "@/lib/acceso";
import { AVISO_COMPLEMENTA } from "@/lib/emergencias";
import { vueltaTrasFallo } from "@/lib/mapa/salida-a-google";

/**
 * Puerta de acceso — aviso con boton, no porton ni redireccion muda (ADR-048).
 *
 * Historia en tres actos, todos con feedback del equipo probando con cuentas reales:
 *  - ADR-027/035: porton a pantalla completa. Cerro mal: cerrar sesion aterrizaba en el
 *    porton y parecia que salir era volver a entrar.
 *  - ADR-045: redireccion muda a la home. Cerro mal al reves: tocar "Reportar ahora" sin
 *    sesion rebotaba a Inicio sin explicar nada — "el boton se rompio".
 *  - ADR-048 (esto): aviso claro con boton de Google en la ruta protegida, con salida
 *    "Volver al inicio". El signOut sigue aterrizando en la home (eso no se toca), asi
 *    que este aviso solo aparece por navegacion intencional a reportar/circulo/cuenta.
 *
 * Lo que se conserva de la puerta original:
 *  - El aviso de error de login: NextAuth vuelve a la raiz con ?error=CODIGO cuando algo
 *    falla, y sin este aviso la persona reintenta a ciegas.
 *  - La espera sobria mientras se resuelve la sesion en rutas protegidas, para no
 *    parpadear contenido que quiza haya que quitar.
 *  - LA VALVULA: sin credenciales de Google configuradas, todo pasa. Un despliegue sin
 *    variables de entorno no puede dejar rutas inaccesibles.
 */

/**
 * NextAuth vuelve a la raiz con ?error=CODIGO cuando el login falla. Hay que leerlo:
 * si no, la persona vuelve a la home sin ninguna pista de que paso y lo unico que
 * puede hacer es volver a intentar a ciegas.
 */
function mensajeDeError(codigo: string): string {
  switch (codigo) {
    case "Configuration":
      return "El acceso con Google no está bien configurado todavía. Avisa al equipo: sin eso no se puede entrar.";
    case "AccessDenied":
      return "Google no autorizó el acceso. Si cancelaste sin querer, puedes intentarlo otra vez.";
    case "OAuthAccountNotLinked":
      return "Esa cuenta ya está vinculada de otra forma. Prueba con otra cuenta de Google.";
    case "Verification":
      return "El enlace de acceso caducó. Inténtalo de nuevo.";
    default:
      return "No se pudo completar el acceso. Inténtalo de nuevo.";
  }
}

/** Espera sobria mientras se resuelve la sesion o corre la redireccion. */
function Cargando() {
  return (
    <div className="grid min-h-dvh place-items-center bg-fondo" aria-busy="true">
      <SimboloMarca className="h-14 w-14 motion-safe:animate-pulse" />
      <span className="sr-only">Cargando</span>
    </div>
  );
}

/** Copy puntual segun la ruta que pidio la cuenta (ADR-048). */
const COPY_POR_RUTA: Record<string, { titulo: string; bajada: string }> = {
  "/reportar": {
    titulo: "Entra con Google para reportar",
    bajada:
      "Para evitar avisos falsos, entra con Google. Tu nombre y tu correo no se publican: la red solo ve un alias.",
  },
  "/circulo": {
    titulo: "Entra con Google para crear tu Círculo",
    bajada:
      "Compartes tu ubicación solo con quien tú elijas y por el rato que decidas. Tu nombre y tu correo no se publican.",
  },
  "/cuenta": {
    titulo: "Entra con Google para ver tu cuenta",
    bajada: "Aquí están tu alias y tus datos.",
  },
};
const COPY_POR_DEFECTO = {
  titulo: "Esta sección pide entrar",
  bajada: "Tu nombre y tu correo no se publican: la red solo ve un alias.",
};

export function PuertaAcceso({ children }: { children: ReactNode }) {
  const { status } = useSession();
  const googleDisponible = useGoogleDisponible();
  const pathname = usePathname();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [abriendo, setAbriendo] = useState(false);

  useEffect(() => {
    const codigo = new URLSearchParams(window.location.search).get("error");
    // Quien salió a Google desde un aviso vuelve a él, y el motivo sale igual (ADR-168).
    const alAviso = vueltaTrasFallo(() => window.sessionStorage, codigo !== null, Date.now());
    if (!codigo) return;

    setError(mensajeDeError(codigo));
    if (alAviso) {
      router.replace(alAviso);
      return;
    }
    // Se limpia la URL para que el aviso no reaparezca al recargar ni viaje si se comparte.
    const url = new URL(window.location.href);
    url.searchParams.delete("error");
    window.history.replaceState({}, "", url.toString());
  }, [router]);

  const protegida = rutaRequiereSesion(pathname);
  const pideCuenta = protegida && googleDisponible && status === "unauthenticated";

  // Si venia con una invitacion del circulo (#v=...), se guarda ANTES de que el OAuth se
  // lleve la URL: el fragmento no sobrevive la vuelta de Google y, sin esto, quien abrio
  // el enlace de un familiar tenia que pedirlo de nuevo despues de entrar (ADR-046).
  useEffect(() => {
    if (!pideCuenta) return;
    const hash = window.location.hash;
    if (pathname === "/circulo" && hash.startsWith("#v=")) {
      try {
        window.sessionStorage.setItem("vecino-seguro:invitacion-pendiente", hash);
      } catch {
        // Sin sessionStorage la invitacion se pierde, como antes: no es peor.
      }
    }
  }, [pideCuenta, pathname]);

  // Rutas libres (Inicio, Mapa, Arquitectura, landing): nunca esperan ni exigen sesion.
  // El login fallido vuelve aqui (auth.ts: pages.error = "/"), asi que el aviso vive aqui.
  if (!protegida) {
    return (
      <ErrorDeAcceso value={error}>
        {error ? (
          <div className="mx-auto max-w-lg px-4 pt-3">
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-alerta/40 bg-alerta/10 p-3"
            >
              <Icono nombre="alerta" className="mt-0.5 h-4 w-4 shrink-0 text-alerta" />
              <p className="text-base leading-relaxed text-texto/90">{error}</p>
            </div>
          </div>
        ) : null}
        {children}
      </ErrorDeAcceso>
    );
  }

  if (status === "loading") return <Cargando />;

  // Sesion iniciada, o despliegue sin login configurado: pasa.
  // El primer `null` deja a `children` en el mismo lugar que arriba: si no, React rehace la app y la barra
  // en cada paso entre una pantalla libre y una con cuenta, y la pestaña elegida no podría deslizarse.
  if (status === "authenticated" || !googleDisponible) return <ErrorDeAcceso value={null}>{null}{children}</ErrorDeAcceso>;

  // Navegacion intencional a una ruta protegida sin sesion: aviso claro con el boton de
  // entrar y una salida visible. Ni porton sorpresa (ADR-045) ni rebote mudo (ADR-048).
  const copy = COPY_POR_RUTA[pathname] ?? COPY_POR_DEFECTO;

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-lg flex-col justify-center px-6">
      <span className="grid h-12 w-12 place-items-center rounded-2xl bg-marca/15 text-marca">
        <Icono nombre="candado" className="h-6 w-6" />
      </span>

      <h1 className="mt-4 text-xl font-semibold tracking-tight text-texto">{copy.titulo}</h1>
      {/* Los números van antes que la explicación: con letra grande quedaban muy abajo. */}
      {pathname === "/reportar" ? <LlamadaUrgente className="mt-4" /> : null}

      <p className={`${pathname === "/reportar" ? "mt-5" : "mt-2"} text-base leading-relaxed text-suave`}>
        {copy.bajada}
      </p>

      <div className="mt-5 space-y-3">
        {error ? (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-alerta/40 bg-alerta/10 p-3"
          >
            <Icono nombre="alerta" className="mt-0.5 h-4 w-4 shrink-0 text-alerta" />
            <p className="text-base leading-relaxed text-texto/90">{error}</p>
          </div>
        ) : null}

        <button
          type="button"
          disabled={abriendo}
          onClick={() => {
            setAbriendo(true);
            // De vuelta a la MISMA ruta que lo pidio: quien toco Reportar va a reportar.
            void signIn("google", { redirectTo: pathname });
          }}
          className="toque flex w-full items-center justify-center gap-2.5 rounded-xl bg-white text-sm font-semibold text-[#1f1f1f] transition motion-safe:active:scale-[0.99] disabled:opacity-60"
        >
          <LogoGoogle />
          {abriendo ? "Abriendo Google…" : "Continuar con Google"}
        </button>

        <BotonEnlace
          href="/"
          variante="secundario"
        >
          Volver al inicio
        </BotonEnlace>

        <p className="text-center text-base leading-relaxed text-tenue">
          Tu correo no se publica ni se comparte con la red. La red solo ve tu alias.
        </p>
        <p className="text-center text-base leading-relaxed text-suave">{AVISO_COMPLEMENTA}</p>
      </div>
    </div>
  );
}
