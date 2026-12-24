"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useApp } from "@/components/proveedores/AppProvider";
import { useCirculo } from "@/components/proveedores/CirculoProvider";
import { useGoogleDisponible } from "@/components/proveedores/SesionProvider";
import { RedesSociales } from "@/components/promocion/RedesSociales";
import { Icono, type NombreIcono } from "@/components/ui/Icono";
import { SimboloMarca } from "@/components/ui/SimboloMarca";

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
  href: string;
  etiqueta: string;
  icono: NombreIcono;
  destacada?: boolean;
  /** Solo se muestra con sesion de Google iniciada (ADR-102). */
  requiereSesion?: boolean;
}

const PESTANAS: readonly Pestana[] = [
  { href: "/", etiqueta: "Inicio", icono: "inicio" },
  { href: "/mapa", etiqueta: "Mapa", icono: "mapa" },
  { href: "/reportar", etiqueta: "Reportar", icono: "reportar", destacada: true },
  { href: "/circulo", etiqueta: "Círculo", icono: "circulo", requiereSesion: true },
  { href: "/cuenta", etiqueta: "Cuenta", icono: "cuenta" },
];

export function BarraPestanas() {
  const ruta = usePathname();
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

  return (
    <nav
      aria-label="Navegación principal"
      /*
       * Una sola barra con dos formas (ADR-028): abajo y horizontal en movil, lateral y
       * vertical desde `md`. Se resuelve con clases responsivas y no con JavaScript para
       * que no haya diferencia entre lo que se pinta en el servidor y en el cliente.
       *
       * En un reloj (menos de 224 px) cinco pestañas de 44 px no caben y «Cuenta» quedaba
       * cortada: ahí se reparten el ancho (V2-063). El alto sigue siendo de 44.
       */
      className="fixed inset-x-0 bottom-0 z-50 border-t border-borde bg-superficie/95 backdrop-blur safe-abajo md:inset-y-0 md:right-auto md:w-60 md:border-r md:border-t-0 md:pb-0"
    >
      {/* Solo en escritorio: la barra lateral tiene sitio para la marca. */}
      <div className="hidden items-center gap-3.5 px-5 pb-2 pt-6 md:flex">
        <SimboloMarca className="h-7 w-7" />
        <span className="text-sm font-semibold tracking-tight text-texto">Vecino Seguro</span>
      </div>

      <ul className="mx-auto flex max-w-lg items-stretch justify-between px-1 md:mx-0 md:max-w-none md:flex-col md:items-stretch md:gap-1 md:px-3 md:pt-2">
        {visibles.map((pestana) => {
          const activa = ruta === pestana.href;
          if (pestana.destacada) {
            return (
              <li key={pestana.href} className="flex flex-1 justify-center md:flex-none">
                <Link
                  href={pestana.href}
                  aria-current={activa ? "page" : undefined}
                  aria-label="Reportar: crear un reporte nuevo"
                  className={`toque max-[14rem]:min-w-0! -mt-5 flex w-full flex-col items-center gap-1 pb-2 md:mt-2 md:mb-1 md:flex-row md:justify-start md:gap-3 ${activa ? "md:bg-marca-oscura" : "md:border md:border-marca/60"} md:rounded-xl md:px-3 md:pb-0`}
                >
                  <span
                    className={`grid h-12 w-12 place-items-center rounded-full border-4 border-fondo shadow-lg transition md:h-6 md:w-6 md:border-0 md:bg-transparent md:shadow-none ${
                      activa ? "bg-marca-oscura text-marca" : "bg-marca text-sobre-marca"
                    } md:text-marca`}
                  >
                    <Icono nombre={pestana.icono} className="h-6 w-6 md:h-5 md:w-5" />
                  </span>
                  <span
                    className="text-[length:min(0.75rem,3.4vw)] font-semibold text-suave md:text-sm md:text-marca"
                  >
                    {pestana.etiqueta}
                  </span>
                </Link>
              </li>
            );
          }

          return (
            <li key={pestana.href} className="flex flex-1 md:flex-none">
              <Link
                href={pestana.href}
                aria-current={activa ? "page" : undefined}
                className={`toque max-[14rem]:min-w-0! flex w-full flex-col items-center justify-center gap-1 py-2.5 transition md:flex-row md:justify-start md:gap-3 md:rounded-xl md:px-3 md:py-2 ${
                  activa ? "text-marca md:bg-marca/10" : "text-tenue md:hover:bg-superficie-alta"
                }`}
              >
                <Icono nombre={pestana.icono} className="h-5 w-5 shrink-0" />
                <span className="max-w-full truncate px-0.5 text-[length:min(0.75rem,3.4vw)] font-medium leading-none md:px-0 md:text-sm">
                  {pestana.etiqueta}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>

      {/* Solo escritorio: redes del proyecto al pie de la barra lateral (ADR-055). */}
      <div className="absolute inset-x-0 bottom-5 hidden md:flex md:justify-center">
        <RedesSociales />
      </div>
    </nav>
  );
}
