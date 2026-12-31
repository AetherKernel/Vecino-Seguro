"use client";

import { AnimatePresence } from "motion/react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { useEnTerminos } from "@/components/consentimiento/useEnTerminos";
import { PanelLateral } from "@/components/movimiento/PanelLateral";
import { bajoDemanda, type FalloDeCarga } from "@/components/ui/bajoDemanda";
import { Boton, FilaBotones } from "@/components/ui/Boton";
import { BotonReintento } from "@/components/ui/BotonReintento";
import { useSinConexion } from "@/components/ui/useSinConexion";
import { useSinToqueRepetido } from "@/components/ui/useSinToqueRepetido";
import { Icono } from "@/components/ui/Icono";
import { obtenerCategoria } from "@/lib/categorias";
import { pasoDeTecla, USAN_LAS_FLECHAS, type Recorrido } from "@/lib/mapa/recorrido";
import type { Reporte } from "@/lib/tipos";
import { focoAlCerrar } from "./foco-al-cerrar";

interface PropsHoja {
  reporte: Reporte;
  abierta: boolean;
  onCerrar: () => void;
  alCerrarse: () => void;
  mapa?: RefObject<HTMLElement | null>;
  aMedias?: boolean;
  pagina?: RefObject<number | null>;
}

/** Qué se dice cuando el detalle no se pudo descargar, en la hoja y en el panel. */
function FalloDelDetalle({
  fallos,
  reintentar,
  probando,
  onCerrar,
}: FalloDeCarga & { onCerrar: () => void }) {
  const sinConexion = useSinConexion();
  return (
    <>
      <p className="text-base font-semibold text-texto">No pudimos abrir este aviso</p>
      <p className="text-base leading-relaxed text-suave">
        {sinConexion
          ? "Parece que no hay conexión. Cuando vuelva, inténtalo de nuevo."
          : fallos > 1
            ? "Sigue sin abrir. Si tienes conexión, puede haber una versión nueva de la app: recarga la página."
            : "Revisa tu conexión y vuelve a intentar. Lo demás de esta pantalla sigue aquí."}
      </p>
      <FilaBotones>
        <Boton onClick={onCerrar} variante="secundario">
          Cerrar
        </Boton>
        <BotonReintento fallos={fallos} reintentar={reintentar} probando={probando} />
      </FilaBotones>
    </>
  );
}

/**
 * La hoja de detalle (Base UI) no viaja con la pantalla: se descarga al abrir el primer aviso. Si
 * esa descarga falla, el resto de la pantalla (Mapa o Cuenta) sigue ahí y se dice qué pasó.
 */
const HojaCargada = bajoDemanda<PropsHoja>(
  () => import("@/components/reportes/HojaDetalle").then((m) => m.HojaDetalle),
  {
    fallo: ({ onCerrar, alCerrarse, pagina }, estado) => (
      <div
        role="alert"
        className="tarjeta fixed inset-x-4 bottom-24 z-[60] mx-auto max-w-md space-y-3 p-4 shadow-lg"
      >
        <FalloDelDetalle
          {...estado}
          onCerrar={() => {
            onCerrar();
            alCerrarse();
            if (typeof pagina?.current === "number") window.scrollTo({ top: pagina.current, behavior: "instant" });
            if (pagina) pagina.current = null;
          }}
        />
      </div>
    ),
  },
);

/**
 * Se deja siempre montada y se abre con un `reporte`. Al cerrar, la pantalla ya queda libre
 * (`reporte` es null) y aquí se guarda el último solo hasta que la hoja termina de deslizarse: tocar
 * otro aviso mientras tanto la vuelve a subir con el nuevo.
 *
 * Con los Términos a la vista no se dibuja, porque quedaría encima y se llevaría el toque (V2-149). Quien
 * la usa conserva su `reporte`: al aceptar, se abre sola.
 */
export function HojaDetalle({
  reporte,
  onCerrar,
  mapa,
  aMedias,
  pagina,
}: {
  reporte: Reporte | null;
  onCerrar: () => void;
  /** El recuadro del mapa, si la pantalla tiene uno: la hoja ofrece «Ver en el mapa» y lleva ahí. */
  mapa?: RefObject<HTMLElement | null>;
  /** Se abre a media altura, para que el mapa se vea encima. */
  aMedias?: boolean;
  /** Dónde estaba la página antes de subir al mapa: la hoja la devuelve ahí al cerrarse. */
  pagina?: RefObject<number | null>;
}) {
  useSinToqueRepetido(reporte?.id);
  const enTerminos = useEnTerminos();
  const [ultimo, setUltimo] = useState(reporte);
  if (reporte && reporte !== ultimo) setUltimo(reporte);
  const alCerrarse = useCallback(() => setUltimo(null), []);
  const visible = reporte ?? ultimo;
  if (!visible || enTerminos) return null;
  return (
    <HojaCargada
      reporte={visible}
      abierta={reporte !== null}
      onCerrar={onCerrar}
      alCerrarse={alCerrarse}
      mapa={mapa}
      aMedias={aMedias}
      pagina={pagina}
    />
  );
}

const ContenidoCargado = bajoDemanda<{ reporte: Reporte; onCerrar: () => void; enPanel: boolean }>(
  () => import("@/components/reportes/HojaDetalle").then((m) => m.Contenido),
  {
    cargando: () => <p className="p-4 text-sm text-tenue">Abriendo el aviso…</p>,
    fallo: ({ onCerrar }, estado) => (
      <div role="alert" className="space-y-3 p-4">
        <FalloDelDetalle {...estado} onCerrar={onCerrar} />
      </div>
    ),
  },
);

/**
 * «Anterior», «3 de 56» y «Siguiente». Va fuera del aviso, que se monta de nuevo con cada uno: así el botón
 * sigue bajo el ratón y conserva el foco. En el extremo se apaga sin perderlo.
 */
function Recorrer({
  recorrido,
  reporte,
  onIr,
}: {
  recorrido: Recorrido;
  reporte: Reporte;
  onIr: (id: string) => void;
}) {
  const boton = (hacia: "anterior" | "siguiente") => {
    const id = recorrido[hacia];
    return {
      variante: "secundario" as const,
      tamano: "chico" as const,
      "data-repetible": "",
      "aria-disabled": id === null,
      "aria-keyshortcuts": hacia === "anterior" ? "ArrowLeft" : "ArrowRight",
      className: "aria-disabled:cursor-default aria-disabled:opacity-50",
      onClick: () => id !== null && onIr(id),
    };
  };
  return (
    <div data-recorrer="" className="hidden items-center justify-between gap-2 border-b border-borde px-4 py-2 lg:flex">
      <Boton {...boton("anterior")}>
        <Icono nombre="flecha" className="h-4 w-4 rotate-180" />
        Anterior
      </Boton>
      <p role="status" className="text-center text-xs tabular-nums text-tenue">
        {recorrido.lugar}
        {/* El foco se queda en el botón: quien no ve la ficha necesita oír qué se abrió. */}
        <span className="sr-only">
          : {obtenerCategoria(reporte.categoria).nombre}, {reporte.zonaNombre}
        </span>
      </p>
      <Boton {...boton("siguiente")}>
        Siguiente
        <Icono nombre="flecha" className="h-4 w-4" />
      </Boton>
    </div>
  );
}

/**
 * El detalle en el panel de la derecha (pantallas anchas, V2-057): tapa la lista en vez de la
 * pantalla entera, así el mapa sigue a la vista y se puede tocar otro aviso. No es modal; Escape
 * o «Volver a la lista» lo cierran y el foco vuelve a lo que lo abrió. Va siempre montado, y quien
 * lo usa deja la lista `inert` mientras hay un `reporte`. Espera a los Términos, como la hoja: si no,
 * Escape lo cerraría sin que se vea.
 */
export function DetalleEnPanel({
  reporte: pedido,
  onCerrar,
  recorrido = null,
  onIr,
  className = "",
}: {
  reporte: Reporte | null;
  onCerrar: () => void;
  /** Qué hay antes y después en la lista. */
  recorrido?: Recorrido | null;
  /** Abre otro aviso sin volver a la lista. */
  onIr: (id: string) => void;
  className?: string;
}) {
  const enTerminos = useEnTerminos();
  const reporte = enTerminos ? null : pedido;
  const panel = useRef<HTMLElement>(null);
  const origen = useRef<HTMLElement | null>(null);
  const ultimo = useRef<string | null>(null);
  const id = reporte?.id ?? null;
  const abierto = useRef(false);
  useSinToqueRepetido(id);

  useLayoutEffect(() => {
    const activo = document.activeElement;
    if (id !== null) {
      // Al pasar de un aviso a otro desde el propio panel, el origen es el primero.
      if (activo instanceof HTMLElement && !panel.current?.contains(activo)) {
        origen.current = activo === document.body ? null : activo;
      }
      // Si ya estaba abierto, el otro aviso solo se aclara: la cascada es para cuando llega el panel.
      panel.current?.toggleAttribute("data-cambia", abierto.current);
      abierto.current = true;
      ultimo.current = id;
      panel.current?.scrollTo(0, 0);
      if (!activo?.closest("[data-recorrer]")) panel.current?.focus({ preventScroll: true });
      return;
    }
    if (!abierto.current) return;
    abierto.current = false;
    // Si se cerró tocando otra cosa («Mi ubicación», el buscador), el foco ya está donde debe. El panel
    // sigue aquí mientras sale, así que lo que quedó enfocado dentro cuenta como perdido.
    if (activo && activo !== document.body && !panel.current?.contains(activo)) return;
    const contenido = document.getElementById("contenido");
    // Si se abrió desde la lista y se pasó a otros, la fila que toca es la del último.
    const fila =
      origen.current?.closest("[data-fila]") && ultimo.current !== null
        ? document.querySelector<HTMLElement>(`[data-fila="${CSS.escape(ultimo.current)}"] button`)
        : null;
    const destino = focoAlCerrar(fila ?? origen.current, contenido);
    if (destino instanceof HTMLElement) destino.focus({ preventScroll: true });
  }, [id]);

  // En `document` y no en el panel: si el foco se perdió (el botón tocado ya no está), igual cierra.
  useEffect(() => {
    if (id === null) return;
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !e.defaultPrevented) onCerrar();
      const paso = pasoDeTecla(e);
      if (!paso || (e.target instanceof Element && e.target.closest(USAN_LAS_FLECHAS))) return;
      const otro = recorrido?.[paso];
      if (!otro) return;
      e.preventDefault();
      onIr(otro);
    };
    document.addEventListener("keydown", alTeclear);
    return () => document.removeEventListener("keydown", alTeclear);
  }, [id, onCerrar, onIr, recorrido]);

  return (
    <AnimatePresence>
      {reporte ? (
        <PanelLateral
          key="detalle"
          ref={panel}
          tabIndex={-1}
          aria-label="Detalle del aviso"
          className={`relative overflow-y-auto overscroll-contain bg-superficie pb-8 outline-none! ${className}`}
        >
          {recorrido ? <Recorrer recorrido={recorrido} reporte={reporte} onIr={onIr} /> : null}
          <ContenidoCargado key={reporte.id} reporte={reporte} onCerrar={onCerrar} enPanel />
        </PanelLateral>
      ) : null}
    </AnimatePresence>
  );
}
