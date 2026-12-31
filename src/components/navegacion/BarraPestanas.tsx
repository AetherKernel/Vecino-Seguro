"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { startTransition, useOptimistic, type CSSProperties } from "react";
import { useApp } from "@/components/proveedores/AppProvider";
import { useCirculo } from "@/components/proveedores/CirculoProvider";
import { useGoogleDisponible } from "@/components/proveedores/SesionProvider";
import { RedesSociales } from "@/components/promocion/RedesSociales";
import { Icono, type NombreIcono } from "@/components/ui/Icono";
import { SimboloMarca } from "@/components/ui/SimboloMarca";
import { repetirPestana, type RutaPestana } from "@/lib/pestanas";

/**
 * Barra inferior fija.
 *
 * Cinco pestanas: Inicio, Mapa, Reportar, Circulo y Cuenta. "Arquitectura" ya no esta en
 * la barra: es de quien quiere ver como esta hecho, y se llega desde "Acerca de".
 *
 * Dos modos (ADR-043):
 *  - Visitante (login configurado, sin sesion): Inicio, Mapa y Reportar en el centro.
 *    Reportar pide entrar con Google al tocarlo, con el motivo en pantalla (PuertaAcceso).
 *  - Con sesion (o sin login configurado): las cinco. "Circulo" sigue exigiendo sesion
 *    (ADR-102).
 */

interface Pestana {
  href: RutaPestana;
  etiqueta: string;
  icono: NombreIcono;
  destacada?: boolean;
  /** Solo se muestra con sesion de Google iniciada (ADR-102). */
  requiereSesion?: boolean;
}

/** En el orden de `RUTAS_PESTANAS`: por él se decide de qué lado entra cada pantalla. */
const PESTANAS: readonly Pestana[] = [
  { href: "/", etiqueta: "Inicio", icono: "inicio" },
  { href: "/mapa", etiqueta: "Mapa", icono: "mapa" },
  { href: "/reportar", etiqueta: "Reportar", icono: "reportar", destacada: true },
  { href: "/circulo", etiqueta: "Círculo", icono: "circulo", requiereSesion: true },
  { href: "/cuenta", etiqueta: "Cuenta", icono: "cuenta" },
];

/** El icono de la pestaña elegida crece un poco, con el mismo resorte que el fondo. */
const GESTO = "motion-safe:transition-transform duration-(--dur-hoja) ease-(--curva-resorte)";

export function BarraPestanas() {
  const ruta = usePathname();
  // La pestaña recién tocada, mientras su pantalla carga: la barra responde al dedo. React la olvida
  // sola en cuanto cambia la ruta. `aria-current` no la mira: dice dónde se está de verdad.
  const [destino, setDestino] = useOptimistic<RutaPestana | null>(null);
  const { habilitado: circuloHabilitado } = useCirculo();
  const { cuenta } = useApp();
  const googleDisponible = useGoogleDisponible();

  // Modo visitante (ADR-043): hay login configurado pero nadie ha entrado.
  // Sin credenciales en el despliegue, la barra completa sigue: no hay forma de entrar.
  const visitante = googleDisponible && !cuenta;

  // Lo que ve el visitante: inicio, mapa y el boton de reportar. Circulo y cuenta llegan al entrar.
  const RUTAS_VISITANTE = ["/", "/mapa", "/reportar"];
  const visibles = visitante
    ? PESTANAS.filter((p) => RUTAS_VISITANTE.includes(p.href))
    : PESTANAS.filter((p) => !p.requiereSesion || circuloHabilitado);
  const celda = visibles.findIndex((p) => p.href === (destino ?? ruta));
  // Con el teléfono echado, en el Mapa la barra va a la izquierda, angosta y en columna (ADR-147): abajo se
  // llevaba el alto que le falta al mapa y el círculo de «Reportar» tapaba sus botones (V2-095).
  const columna = ruta === "/mapa";

  return (
    <nav
      aria-label="Navegación principal"
      data-barra=""
      /*
       * Una sola barra con dos formas (ADR-028): abajo y horizontal en movil, lateral y
       * vertical con la variante `lateral` (globals.css): desde 768 px de ancho si hay
       * 480 de alto, y siempre desde 1024. Un celular en horizontal conserva la de abajo (V2-062).
       * Se resuelve con clases responsivas y no con JavaScript para
       * que no haya diferencia entre lo que se pinta en el servidor y en el cliente.
       *
       * En un reloj (menos de 224 px) cinco pestañas de 44 px no caben y «Cuenta» quedaba
       * cortada: ahí se reparten el ancho (V2-063). El alto sigue siendo de 44.
       */
      className={`fixed inset-x-0 bottom-0 z-50 border-t border-borde bg-superficie/95 backdrop-blur safe-abajo lateral:inset-y-0 lateral:right-auto lateral:w-60 lateral:border-r lateral:border-t-0 lateral:pb-0 ${
        columna
          ? "apaisado:inset-y-0 apaisado:right-auto apaisado:w-[calc(76px+env(safe-area-inset-left,0px))] apaisado:overflow-y-auto apaisado:border-r apaisado:border-t-0 apaisado:pb-0 apaisado:pl-[env(safe-area-inset-left,0px)]"
          : ""
      }`}
    >
      {/* Solo en escritorio: la barra lateral tiene sitio para la marca. */}
      <div className="hidden items-center gap-3.5 px-5 pb-2 pt-6 lateral:flex">
        <SimboloMarca className="h-7 w-7" />
        <span className="text-sm font-semibold tracking-tight text-texto">Vecino Seguro</span>
      </div>

      {/* Celdas iguales, a lo ancho o a lo alto: el fondo de la elegida se corre un número entero de celdas. */}
      <ul
        className={`mx-auto grid max-w-lg auto-cols-fr grid-flow-col px-1 lateral:mx-0 lateral:max-w-none lateral:grid-flow-row lateral:auto-rows-fr lateral:gap-2 lateral:px-3 lateral:pt-2 ${
          columna ? "apaisado:min-h-full apaisado:max-w-none apaisado:grid-flow-row apaisado:auto-rows-fr" : ""
        }`}
      >
        {visibles.map((pestana, i) => {
          const elegida = i === celda;
          return (
            <li key={pestana.href} className="relative flex">
              {i === 0 && celda >= 0 ? (
                <span
                  // Si cambia cuántas pestañas hay (al entrar o salir de la cuenta), aparece ya en su sitio.
                  key={visibles.length}
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-1 -z-10 translate-x-[calc(var(--celda)*(100%+0.5rem))] rounded-xl bg-marca/10 lateral:inset-0 lateral:translate-x-0 lateral:translate-y-[calc(var(--celda)*(100%+0.5rem))] ${GESTO} ${
                    columna ? "apaisado:translate-x-0 apaisado:translate-y-[calc(var(--celda)*(100%+0.5rem))]" : ""
                  }`}
                  style={{ "--celda": celda } as CSSProperties}
                />
              ) : null}
              <Link
                href={pestana.href}
                aria-current={ruta === pestana.href ? "page" : undefined}
                data-reportar={pestana.destacada ? "" : undefined}
                aria-label={pestana.destacada ? "Reportar: publicar un aviso nuevo" : undefined}
                onNavigate={() => startTransition(() => setDestino(pestana.href))}
                // Tocar la pestaña en la que ya se está la devuelve a como se abrió. Con Ctrl o Mayús se abre aparte.
                onClick={(e) => {
                  if (ruta !== pestana.href || e.ctrlKey || e.metaKey || e.shiftKey) return;
                  // Si la pantalla lo resuelve sola, no se navega: chocaría con el «Atrás» que cierra el aviso (ADR-150).
                  if (repetirPestana(pestana.href)) e.preventDefault();
                }}
                className={`toque max-[14rem]:min-w-0! flex w-full flex-col items-center gap-1 lateral:flex-row lateral:justify-start lateral:gap-3 lateral:rounded-xl lateral:px-3 ${columna ? "apaisado:justify-center apaisado:gap-[4px] apaisado:overflow-hidden apaisado:py-[2px]" : ""} ${
                  pestana.destacada
                    ? `-mt-5 pb-2 lateral:mt-0 lateral:border lateral:pb-0 ${columna ? "apaisado:mt-0 apaisado:pb-0" : ""} ${elegida ? "lateral:border-transparent" : "lateral:border-marca/60"}`
                    : `justify-center py-2.5 transition lateral:py-2 ${elegida ? "text-marca" : "text-tenue lateral:hover:bg-superficie-alta"}`
                }`}
              >
                {pestana.destacada ? (
                  <>
                    <span
                      className={`grid h-12 w-12 place-items-center rounded-full border-4 border-fondo shadow-lg transition lateral:h-6 lateral:w-6 lateral:border-0 lateral:bg-transparent lateral:shadow-none ${columna ? "apaisado:h-[28px] apaisado:w-[28px] apaisado:border-0 apaisado:shadow-none" : ""} ${
                        elegida ? "bg-marca-oscura text-marca" : "bg-marca text-sobre-marca"
                      } lateral:text-marca`}
                    >
                      <Icono nombre={pestana.icono} className={`h-6 w-6 lateral:h-5 lateral:w-5 ${columna ? "apaisado:h-[20px] apaisado:w-[20px]" : ""} ${GESTO} ${elegida ? "scale-110" : ""}`} />
                    </span>
                    <span
                      className={`text-[length:min(0.75rem,3.4vw)] font-semibold transition lateral:text-sm lateral:text-marca ${columna ? "apaisado:text-[length:min(0.75rem,14px)]" : ""} ${elegida ? "text-marca" : "text-suave"}`}
                    >
                      {pestana.etiqueta}
                    </span>
                  </>
                ) : (
                  <>
                    <Icono nombre={pestana.icono} className={`h-5 w-5 shrink-0 ${GESTO} ${elegida ? "scale-110" : ""}`} />
                    {/* `truncate` recorta la cola de la «p»: el relleno le hace sitio y el margen lo devuelve. */}
                    <span
                      className={`-mb-0.5 max-w-full truncate px-0.5 pb-0.5 text-[length:min(0.75rem,3.4vw)] font-medium leading-none lateral:px-0 lateral:text-sm ${
                        columna ? "apaisado:text-[length:min(0.75rem,14px)]" : ""
                      }`}
                    >
                      {pestana.etiqueta}
                    </span>
                  </>
                )}
              </Link>
            </li>
          );
        })}
      </ul>

      {/* Solo escritorio: redes del proyecto al pie de la barra lateral (ADR-055). */}
      <div className="absolute inset-x-0 bottom-5 hidden lateral:flex lateral:justify-center">
        <RedesSociales />
      </div>
    </nav>
  );
}
