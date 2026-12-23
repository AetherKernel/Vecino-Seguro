/** WebGL2 disponible: sin él MapLibre no puede dibujar y se usa el mapa de respaldo (Leaflet). */
export function soportaWebGL2(): boolean {
  try {
    if (typeof document === "undefined") return false;
    const lienzo = document.createElement("canvas");
    const gl = lienzo.getContext("webgl2");
    const ok = gl !== null;
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return ok;
  } catch {
    return false;
  }
}
