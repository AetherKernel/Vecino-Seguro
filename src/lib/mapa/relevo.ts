import type * as MapLibreGL from "maplibre-gl";

/**
 * Cambia unos avisos por otros fundiéndolos (ADR-143). MapLibre no funde lo que cambia con `setData`, y
 * sus transiciones solo valen para una capa entera. Por eso hay dos juegos iguales de fuente y capas: el
 * oculto carga los avisos nuevos y, cuando están listos, uno aparece y el otro se va. Es el mismo trabajo
 * con 10 avisos que con 200, y mientras tanto el mapa se puede tocar.
 */
export const JUEGOS = ["avisos-a", "avisos-b"] as const;
export type Juego = (typeof JUEGOS)[number];

/** Todo lo que pinta un juego. Con las tres en 0, MapLibre ni siquiera dibuja sus capas. */
const OPACIDADES = [
  ["grupos", "icon-opacity"],
  ["grupos", "text-opacity"],
  ["puntos", "icon-opacity"],
] as const;

export const SIN_AVISOS: GeoJSON.FeatureCollection<GeoJSON.Point> = { type: "FeatureCollection", features: [] };

type MapaDelRelevo = Pick<MapLibreGL.Map, "getSource" | "isSourceLoaded" | "once" | "setPaintProperty">;

/** Un número, o una expresión cuando unos avisos se ven menos que otros (con uno abierto). */
export type Opacidad = number | MapLibreGL.ExpressionSpecification;

/** Lleva un juego a `opacidad`; MapLibre calcula los pasos intermedios, desde donde esté. */
export function ponerOpacidad(
  mapa: Pick<MapLibreGL.Map, "setPaintProperty">,
  juego: Juego,
  opacidad: Opacidad,
  transicion: { duration: number; delay: number },
) {
  for (const [capa, propiedad] of OPACIDADES) {
    mapa.setPaintProperty(`${juego}-${capa}`, `${propiedad}-transition`, transicion);
    mapa.setPaintProperty(`${juego}-${capa}`, propiedad, opacidad);
  }
}

/** El relevo entre los dos juegos, que ya están en el mapa: el primero a la vista con `puestos` y el segundo vacío. */
export function crearRelevo(mapa: MapaDelRelevo, puestos: GeoJSON.FeatureCollection<GeoJSON.Point>) {
  let visto: Juego = JUEGOS[0];
  let ultimos = puestos;
  let turno = 0;
  /** Con qué opacidad se ve el juego a la vista. */
  let plena: Opacidad = 1;
  const fuente = (juego: Juego) => mapa.getSource<MapLibreGL.GeoJSONSource>(juego);

  return {
    /** El juego que responde al toque. */
    visto: () => visto,
    /** Cambia cuánto se ve cada aviso del juego a la vista, y del que lo releve. */
    atenuar(opacidad: Opacidad, ms: number): void {
      plena = opacidad;
      ponerOpacidad(mapa, visto, plena, { duration: ms, delay: 0 });
    },
    /** Deja a medias lo que hubiera pendiente: el estilo del mapa cambió o la pantalla se fue. */
    soltar: () => void turno++,
    /** `ms`: lo que dura el cambio entero; 0 lo hace de golpe. */
    async cambiar(datos: GeoJSON.FeatureCollection<GeoJSON.Point>, ms: number): Promise<void> {
      if (datos === ultimos) return;
      ultimos = datos;
      const mio = ++turno;
      const sale = visto;
      const entra = JUEGOS.find((j) => j !== sale) ?? sale;
      const vigente = () => mio === turno && fuente(entra) !== undefined;
      /** Espera cuadro a cuadro. Responde que no si llegó otro cambio o el estilo del mapa se fue. */
      const esperar = async (listo: () => boolean) => {
        while (vigente() && !listo()) await mapa.once("render");
        return vigente();
      };

      void fuente(entra)?.setData(datos);
      if (!(await esperar(() => mapa.isSourceLoaded(entra)))) return;

      visto = entra;
      // El que se va espera a que el otro esté a medias: lo que sigue en los dos no llega a clarear.
      ponerOpacidad(mapa, entra, plena, { duration: (ms * 2) / 3, delay: 0 });
      ponerOpacidad(mapa, sale, 0, { duration: (ms * 2) / 3, delay: ms / 3 });
      const fin = performance.now() + ms;
      // Se vacía: aunque ya no se vea, sus números le quitarían sitio a los nombres de las calles.
      if (await esperar(() => performance.now() >= fin)) void fuente(sale)?.setData(SIN_AVISOS);
    },
  };
}
