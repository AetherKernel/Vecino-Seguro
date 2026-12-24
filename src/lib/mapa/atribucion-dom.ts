/**
 * La atribución de OpenFreeMap viene en inglés («Data from OpenStreetMap»). Cuando la
 * precarga del estilo funciona se traduce en el JSON (`traducirAtribucion`), pero si falla
 * —una red lenta, un «Reintentar»— MapLibre pide el TileJSON por su cuenta y el texto llega
 * en inglés. Esto lo traduce en el propio control, sea cual sea el camino (V2-023). Solo
 * toca el texto: los enlaces y los nombres quedan como están.
 */
export function traducirTextoAtribucion(texto: string): string {
  return texto.replace(/\bData from\b/g, "Datos de");
}

/** Traduce la atribución del mapa ahora y cada vez que MapLibre la vuelve a dibujar. */
export function observarAtribucion(contenedor: HTMLElement): () => void {
  const traducir = () => {
    const raiz = contenedor.querySelector(".maplibregl-ctrl-attrib-inner");
    if (!raiz) return;
    const recorrido = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
    for (let nodo = recorrido.nextNode(); nodo; nodo = recorrido.nextNode()) {
      const actual = nodo.nodeValue ?? "";
      const nuevo = traducirTextoAtribucion(actual);
      // Solo se escribe si cambia: así el observador no se llama a sí mismo sin fin.
      if (nuevo !== actual) nodo.nodeValue = nuevo;
    }
  };
  traducir();
  const observador = new MutationObserver(traducir);
  observador.observe(contenedor, { childList: true, subtree: true, characterData: true });
  return () => observador.disconnect();
}
