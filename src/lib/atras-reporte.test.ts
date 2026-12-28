import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { alVolverAtras, crearAtrasDeReporte } from "./atras-reporte";
import type { VentanaConHistorial } from "./mapa/enlace";

/** Un historial de mentira: entradas apiladas en la misma dirección, con «Atrás» y «Adelante». */
function navegador() {
  const entradas: unknown[] = [null];
  let donde = 0;
  let oyente: (() => void) | null = null;
  const location = { pathname: "/reportar", search: "" };
  const ir = (pasos: number) => {
    donde += pasos;
    oyente?.();
  };
  const ventana = {
    location,
    history: {
      get state() {
        return entradas[donde];
      },
      pushState: (estado: unknown) => {
        entradas.splice(donde + 1, entradas.length, estado);
        donde += 1;
      },
      back: () => ir(-1),
    },
    addEventListener: (_: string, fn: () => void) => void (oyente = fn),
    removeEventListener: () => void (oyente = null),
  } as unknown as VentanaConHistorial;
  return { ventana, location, ir, total: () => entradas.length, posicion: () => donde };
}

describe("«Atrás» en el paso 2 de Reportar (V2-120)", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it("en el paso 2 deja una sola entrada, y «Atrás» avisa sin salir de la pantalla", () => {
    const n = navegador();
    const visto: string[] = [];
    const atras = crearAtrasDeReporte(n.ventana, (hacia) => visto.push(hacia));
    atras.entrar();
    vi.runAllTimers();
    atras.entrar();
    vi.runAllTimers();
    expect(n.total()).toBe(2);
    n.ir(-1);
    n.ir(1);
    expect(visto).toEqual(["atras", "adelante"]);
  });

  it("al volver al paso 1 con un botón la entrada se retira; sin entrada no se toca el historial", () => {
    const n = navegador();
    const atras = crearAtrasDeReporte(n.ventana, () => {});
    atras.salir();
    expect(n.posicion()).toBe(0);
    atras.entrar();
    vi.runAllTimers();
    atras.salir();
    expect(n.posicion()).toBe(0);
  });

  it("si la pantalla cambia antes de anotar la entrada, no se anota; y otra pantalla no la mueve", () => {
    const n = navegador();
    const alMoverse = vi.fn();
    const atras = crearAtrasDeReporte(n.ventana, alMoverse);
    atras.entrar()();
    vi.runAllTimers();
    expect(n.total()).toBe(1);
    atras.entrar();
    vi.runAllTimers();
    n.location.pathname = "/";
    n.ir(-1);
    expect(alMoverse).not.toHaveBeenCalled();
  });

  it("cada paso responde a lo suyo y lo publicado no se vuelve a ofrecer", () => {
    expect(alVolverAtras("categoria", false)).toBeNull();
    expect(alVolverAtras("detalle", false)).toBe("al_paso_1");
    expect(alVolverAtras("enviando", false)).toBe("quedarse");
    expect(alVolverAtras("resultado", false)).toBe("al_paso_1");
    expect(alVolverAtras("resultado", true)).toBe("empezar_de_nuevo");
  });
});
