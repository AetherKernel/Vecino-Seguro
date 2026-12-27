import { ESPERA_TOQUE_MS, RADIO_TOQUE } from "@/lib/toque-repetido";

interface MapaConDobleToque {
  doubleClickZoom: { disable(): void; enable(): void };
}

const PRESIONES = ["mousedown", "touchstart"] as const;

/**
 * Tocar un punto o un grupo ya lleva el mapa hasta él: un segundo toque en el mismo sitio y enseguida no puede
 * cortar ese vuelo ni acercar el mapa por su cuenta (V2-103). MapLibre detiene la cámara con solo apoyar otra
 * vez, así que la repetición se frena en `caja`, que envuelve su lienzo, antes de que le llegue; y se apaga su
 * acercamiento por doble toque. En el resto del mapa todo sigue como siempre.
 */
export function pausarDobleToque(mapa: MapaConDobleToque, caja: EventTarget) {
  let vuelta: ReturnType<typeof setTimeout> | undefined;
  let toque: { x: number; y: number } | null = null;

  const frenar = (e: Event) => {
    const { touches, clientX, clientY } = e as Event & Partial<TouchEvent & MouseEvent>;
    // Con dos dedos es un pellizco, no la repetición de un toque.
    if (!toque || (touches && touches.length > 1)) return;
    const x = touches?.[0]?.clientX ?? clientX ?? 0;
    const y = touches?.[0]?.clientY ?? clientY ?? 0;
    if (Math.hypot(x - toque.x, y - toque.y) > RADIO_TOQUE) return;
    e.preventDefault();
    e.stopPropagation();
  };
  for (const tipo of PRESIONES) caja.addEventListener(tipo, frenar, { capture: true, passive: false });

  const volver = () => {
    toque = null;
    mapa.doubleClickZoom.enable();
  };
  return {
    pausar({ clientX, clientY }: { clientX: number; clientY: number }) {
      toque = { x: clientX, y: clientY };
      mapa.doubleClickZoom.disable();
      clearTimeout(vuelta);
      vuelta = setTimeout(volver, ESPERA_TOQUE_MS);
    },
    soltar() {
      clearTimeout(vuelta);
      for (const tipo of PRESIONES) caja.removeEventListener(tipo, frenar, { capture: true });
      volver();
    },
  };
}
