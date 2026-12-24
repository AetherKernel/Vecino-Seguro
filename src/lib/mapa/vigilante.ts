/**
 * Decide cuándo decir «No pudimos cargar el mapa» y cuándo quitar ese aviso.
 *
 * Perder una tesela en una red móvil es normal y no tumba el mapa: solo cuenta si no llegó
 * ninguna. Lo que sí lo tumba es que falle el estilo o que el primer dibujo tarde demasiado. No
 * sirve preguntarle a MapLibre si «ya cargó»: responde que no mientras quede una tesela pendiente.
 */
export interface VigilanteMapa {
  /** Un error de MapLibre; `deTesela` si trae la tesela que falló. */
  error(motivo: string, deTesela: boolean): void;
  teselaCargada(): void;
  /** El evento `load`: MapLibre lo emite una sola vez, también si las teselas fallaron. */
  dibujado(): void;
  /** Pasó el plazo del primer dibujo. */
  tiempoAgotado(): void;
  /** `false` mientras se cambia el estilo del mapa base; `true` cuando ya está. */
  estiloListo(listo: boolean): void;
}

/**
 * El motivo con el que la pantalla decide qué hacer. MapLibre 6 lanza `GPUInitializationError` si no
 * consigue su contexto WebGL2: ahí toca el mapa ligero, no hablar de la conexión.
 */
export function motivoDeFallo(error: unknown): string {
  if (!(error instanceof Error)) return "carga";
  return error.name === "GPUInitializationError" ? "webgl" : error.message;
}

export function vigilarMapa(avisar: {
  fallo: (motivo: string) => void;
  listo: () => void;
}): VigilanteMapa {
  let cargado = false;
  let conEstilo = false;
  let fallado = false;
  let buenas = 0;
  let malas = 0;

  const fallar = (motivo: string) => {
    if (fallado) return;
    fallado = true;
    avisar.fallo(motivo);
  };
  const recuperar = () => {
    fallado = false;
    avisar.listo();
  };

  return {
    error(motivo, deTesela) {
      if (deTesela) malas += 1;
      else if (!(cargado && conEstilo)) fallar(motivo);
    },
    teselaCargada() {
      buenas += 1;
      if (fallado && cargado && conEstilo) recuperar();
    },
    dibujado() {
      cargado = true;
      if (malas > 0 && buenas === 0) fallar("teselas");
      else recuperar();
    },
    tiempoAgotado() {
      if (!cargado) fallar("tiempo");
    },
    estiloListo(listo) {
      conEstilo = listo;
      // Un cambio de estilo que falló y al final llegó: el aviso sobra.
      if (listo && fallado && cargado && buenas > 0) recuperar();
    },
  };
}
