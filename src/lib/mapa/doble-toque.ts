import { ESPERA_TOQUE_MS } from "@/lib/toque-repetido";

interface MapaConDobleToque {
  doubleClickZoom: { disable(): void; enable(): void };
}

/**
 * Tocar un punto o un grupo ya lleva el mapa hasta él: un segundo toque enseguida no puede, además, acercarlo
 * por su cuenta y cortar el vuelo (V2-103). Se apaga el acercamiento por doble toque mientras dura uno; en el
 * resto del mapa sigue como siempre. Se hace en el primer toque porque en el segundo el punto ya se movió.
 */
export function pausarDobleToque(mapa: MapaConDobleToque) {
  let vuelta: ReturnType<typeof setTimeout> | undefined;
  return {
    pausar() {
      mapa.doubleClickZoom.disable();
      clearTimeout(vuelta);
      vuelta = setTimeout(() => mapa.doubleClickZoom.enable(), ESPERA_TOQUE_MS);
    },
    soltar() {
      clearTimeout(vuelta);
      mapa.doubleClickZoom.enable();
    },
  };
}
