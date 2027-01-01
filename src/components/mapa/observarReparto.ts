import { repartir, type Recuadro, type Reparto } from "@/lib/mapa/controles";

/**
 * Mide los filtros sobre el mapa y dice dónde van el zoom y la brújula, cada vez que cambia el mapa, la fecha elegida
 * o el tamaño de la letra (los márgenes de `filtros` van en rem). `alFinal`: ver `repartir`.
 */
export function observarReparto(
  contenedor: HTMLElement,
  filtros: HTMLElement | null,
  alFinal: boolean,
  poner: (reparto: Reparto) => void,
): () => void {
  const tira = filtros?.firstElementChild;
  const fecha = filtros?.lastElementChild;
  if (!filtros || !tira || !fecha || typeof ResizeObserver === "undefined") return () => undefined;
  const medir = () => {
    const mapa = contenedor.getBoundingClientRect();
    if (mapa.height === 0) return;
    const recuadro = (e: Element): Recuadro => {
      const r = e.getBoundingClientRect();
      return { derecha: mapa.right - r.right, abajo: mapa.bottom - r.bottom, ancho: r.width, alto: r.height };
    };
    const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    poner(
      repartir({ ancho: mapa.width, alto: mapa.height, rem, tira: recuadro(tira), fecha: recuadro(fecha) }, alFinal),
    );
  };
  const observador = new ResizeObserver(medir);
  for (const e of [contenedor, filtros, fecha]) observador.observe(e);
  return () => observador.disconnect();
}
