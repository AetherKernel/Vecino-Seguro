/** Lo único del documento que hace falta: así se prueba sin navegador. */
export type DocumentoVisible = Pick<
  Document,
  "visibilityState" | "addEventListener" | "removeEventListener"
>;

/** Lo que se sigue haciendo con la app oculta, para poder avisar (ADR-134). */
export interface SondeoOculto {
  intervaloMs: number;
  /** Se mira en cada turno: el permiso o los contactos pueden cambiar mientras tanto. */
  haceFalta: () => boolean;
  consultar: () => void;
}

/** Con la app oculta los navegadores no dejan correr un temporizador más seguido que esto. */
export const INTERVALO_OCULTO_MS = 60_000;

/**
 * Consulta al empezar y luego cada `intervaloMs`, pero solo con la app a la vista: oculta no se
 * pregunta nada, salvo lo que diga `oculto`, y al volver se consulta en el momento, sin esperar el
 * intervalo. Es solo para LEER. Enviar la posición propia al Círculo no pasa por aquí: con la app
 * oculta sigue saliendo lo que el GPS acaba de leer (`crearPublicador`).
 *
 * Devuelve la función que lo detiene.
 */
export function sondearALaVista(
  consultar: () => void,
  intervaloMs: number,
  oculto: SondeoOculto | null = null,
  documento: DocumentoVisible = document,
): () => void {
  let id: ReturnType<typeof setInterval> | null = null;
  let aLaVista: boolean | null = null;

  const pausar = () => {
    if (id !== null) clearInterval(id);
    id = null;
  };
  const alCambiar = () => {
    const visible = documento.visibilityState === "visible";
    if (visible === aLaVista) return;
    aLaVista = visible;
    pausar();
    if (visible) {
      consultar();
      id = setInterval(consultar, intervaloMs);
    } else if (oculto) {
      id = setInterval(() => {
        if (oculto.haceFalta()) oculto.consultar();
      }, oculto.intervaloMs);
    }
  };

  alCambiar();
  documento.addEventListener("visibilitychange", alCambiar);
  return () => {
    pausar();
    documento.removeEventListener("visibilitychange", alCambiar);
  };
}
