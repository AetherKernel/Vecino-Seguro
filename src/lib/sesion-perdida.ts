import { conPlazo } from "./plazo";

/** Cada cuánto se insiste mientras el servidor no responde. */
const INTERVALO_MS = 30_000;
/** Con la red colgada, `fetch` puede tardar minutos: pasado esto cuenta como sin respuesta. */
const PLAZO_MS = 8_000;

/** Lo que contestó el servidor. `sin_respuesta` no dice nada de la sesión: hay que volver a preguntar. */
export type RespuestaDeSesion = "hay" | "no_hay" | "sin_respuesta";

/** Lo que hay que decir: nada, que no se sabe si hay sesión, o que el servidor confirmó que no la hay. */
export type EstadoDeSesion = "normal" | "sin_comprobar" | "cerrada";

/**
 * Pregunta por la sesión distinguiendo «no hay» de «no se pudo saber», que next-auth junta en un mismo
 * `null`. No usa `getSession()`: esa avisa a las demás ventanas también cuando falla, y las que
 * todavía tienen la sesión la perderían.
 */
export async function preguntarSesion(): Promise<RespuestaDeSesion> {
  try {
    const datos: unknown = await conPlazo(
      fetch("/api/auth/session", { cache: "no-store" }).then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status.toString()}`);
        return r.json();
      }),
      PLAZO_MS,
    );
    return datos ? "hay" : "no_hay";
  } catch {
    return "sin_respuesta";
  }
}

/**
 * Insiste hasta que el servidor conteste: enseguida, al volver la red, al volver a la vista y cada 30 s.
 * Si dice que no hay sesión, se le cree y se para. Si dice que hay, `releer` hace que la app la vuelva a
 * tomar; se sigue insistiendo hasta que quien llama pare, porque esa lectura también puede fallar.
 */
export function recuperarSesion(opciones: {
  preguntar: () => Promise<RespuestaDeSesion>;
  releer: () => Promise<unknown>;
  avisar: (estado: EstadoDeSesion) => void;
}): () => void {
  let parado = false;
  let preguntando = false;
  let otraVez = false;
  let dicho = false;

  const intentar = async (): Promise<void> => {
    if (preguntando) {
      // Volvió la red mientras un intento viejo seguía colgado: se repite al terminar.
      otraVez = true;
      return;
    }
    preguntando = true;
    let respuesta = await opciones.preguntar();
    if (respuesta === "hay" && !parado) {
      const leida = await conPlazo(opciones.releer(), PLAZO_MS).catch(() => null);
      if (!leida) respuesta = "sin_respuesta";
    }
    preguntando = false;
    if (parado) return;
    if (respuesta === "no_hay") {
      parar();
      // Si el aviso ya estaba a la vista, quitarlo sin más parecería que todo se arregló.
      opciones.avisar(dicho ? "cerrada" : "normal");
      return;
    }
    if (respuesta === "sin_respuesta") {
      dicho = true;
      opciones.avisar("sin_comprobar");
    }
    if (otraVez) {
      otraVez = false;
      if (respuesta === "sin_respuesta") void intentar();
    }
  };

  const alVolver = () => {
    if (document.visibilityState === "visible") void intentar();
  };
  const conRed = () => void intentar();
  const reloj = setInterval(conRed, INTERVALO_MS);
  window.addEventListener("online", conRed);
  document.addEventListener("visibilitychange", alVolver);

  function parar() {
    parado = true;
    clearInterval(reloj);
    window.removeEventListener("online", conRed);
    document.removeEventListener("visibilitychange", alVolver);
  }

  void intentar();
  return parar;
}
