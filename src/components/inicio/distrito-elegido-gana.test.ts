import { type EffectCallback, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ESPERA_PUNTO_MS } from "@/lib/pedido-de-zona";
import { CLAVE_ZONA_ELEGIDA, guardarZonaElegida } from "@/lib/zona-elegida";
import { coordenadaDeDistrito } from "@/lib/zonas";
import { MiZona } from "./MiZona";

/** VS-82: lo que la persona elige en otra tarjeta gana al GPS que «Tu zona» seguía esperando. */
const s = vi.hoisted(() => ({
  celdas: [] as unknown[],
  indice: 0,
  efectos: [] as (() => void)[],
  sucio: false,
  ubicacion: {} as Record<string, unknown>,
}));

// Sin DOM, React no corre efectos ni guarda el estado entre dibujos: estos cuatro ganchos lo hacen.
vi.mock("react", async (original) => {
  const celda = <T>(inicial: () => T): [number, T] => {
    const i = s.indice++;
    if (!(i in s.celdas)) s.celdas[i] = inicial();
    return [i, s.celdas[i] as T];
  };
  return {
    ...(await original<typeof import("react")>()),
    useState: (inicial: unknown) => {
      const [i, valor] = celda(() => (typeof inicial === "function" ? (inicial as () => unknown)() : inicial));
      return [
        valor,
        (nuevo: unknown) => {
          if (Object.is(nuevo, s.celdas[i])) return;
          s.celdas[i] = typeof nuevo === "function" ? (nuevo as (v: unknown) => unknown)(s.celdas[i]) : nuevo;
          s.sucio = true;
        },
      ];
    },
    useRef: (inicial: unknown) => celda(() => ({ current: inicial }))[1],
    useMemo: (calcular: () => unknown) => {
      s.indice++;
      return calcular();
    },
    useEffect: (efecto: EffectCallback, deps: unknown[]) => {
      const [i, antes] = celda<{ deps?: unknown[]; limpiar?: unknown }>(() => ({}));
      if (antes.deps && deps.every((d, k) => Object.is(d, antes.deps?.[k]))) return;
      s.efectos.push(() => {
        if (typeof antes.limpiar === "function") antes.limpiar();
        s.celdas[i] = { deps, limpiar: efecto() };
      });
    },
  };
});
vi.mock("@/components/proveedores/AppProvider", () => ({
  useApp: () => ({ reportes: [], cargando: false, sinLista: false, recargarReportes: async () => {} }),
}));
vi.mock("@/components/proveedores/UbicacionProvider", () => ({ useUbicacion: () => s.ubicacion }));

interface Nodo {
  type?: unknown;
  props?: { children?: ReactNode; onClick?: () => void; onFocus?: () => void };
}

let arbol: Nodo;

/** Dibuja hasta que no queden efectos que cambien algo. */
function dibujar() {
  do {
    s.indice = 0;
    s.sucio = false;
    arbol = MiZona() as Nodo;
    for (const efecto of s.efectos.splice(0)) efecto();
  } while (s.sucio);
}

const texto = (nodo: unknown): string => {
  if (typeof nodo === "string" || typeof nodo === "number") return String(nodo);
  if (Array.isArray(nodo)) return nodo.map(texto).join("");
  return nodo && typeof nodo === "object" ? ` ${texto((nodo as Nodo).props?.children)}` : "";
};
const pantalla = () => texto(arbol).replace(/\s+/g, " ");

const botones = (nodo: unknown): Nodo[] => {
  if (Array.isArray(nodo)) return nodo.flatMap(botones);
  if (!nodo || typeof nodo !== "object") return [];
  const n = nodo as Nodo;
  return [...(n.type === "button" ? [n] : []), ...botones(n.props?.children)];
};

/** Como en el teléfono: el toque pone antes el foco en la tarjeta, que por eso queda abierta. */
const usarMiUbicacion = () => {
  arbol.props?.onFocus?.();
  dibujar();
  const boton = botones(arbol).find((b) => texto(b.props?.children).includes("Usar mi ubicación"));
  boton?.props?.onClick?.();
  dibujar();
};

const leer = (distrito: string, precisionM: number, estado = "lista") => {
  s.ubicacion = {
    coordenada: coordenadaDeDistrito(distrito),
    precisionM,
    estado,
    sinLecturaDesde: null,
    solicitar: () => {},
  };
};

const guardado = new Map<string, string>();

beforeEach(() => {
  vi.useFakeTimers();
  guardado.clear();
  Object.assign(s, { celdas: [], efectos: [] });
  const ventana = Object.assign(new EventTarget(), {
    localStorage: {
      getItem: (k: string) => guardado.get(k) ?? null,
      setItem: (k: string, v: string) => void guardado.set(k, v),
      removeItem: (k: string) => void guardado.delete(k),
    },
    setTimeout,
    clearTimeout,
    innerHeight: 640,
  });
  vi.stubGlobal("window", ventana);
  vi.stubGlobal("document", { activeElement: null, body: {} });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("lo que elige la persona gana al GPS (VS-82)", () => {
  it("elegido en otra tarjeta mientras se espera, el punto bueno ya no lo cambia", () => {
    leer("Comas", 50_000);
    dibujar();
    usarMiUbicacion();
    expect(pantalla()).toContain("Buscando un punto más exacto…");

    guardarZonaElegida("Barranco");
    dibujar();
    expect(pantalla()).toContain("Tu zona: Barranco");

    leer("Comas", 20);
    dibujar();
    expect(guardado.get(CLAVE_ZONA_ELEGIDA)).toBe("Barranco");
    expect(pantalla()).toContain("Tu zona: Barranco");
  });

  it("ni pide elegir de la lista pasado el tope, con el distrito ya elegido", () => {
    leer("Comas", 50_000);
    dibujar();
    usarMiUbicacion();
    guardarZonaElegida("Barranco");
    dibujar();
    vi.advanceTimersByTime(ESPERA_PUNTO_MS);
    dibujar();
    expect(pantalla()).not.toContain("Elige tu distrito de la lista");
  });

  it("se va el mensaje de un pedido anterior", () => {
    guardado.set(CLAVE_ZONA_ELEGIDA, "Lince");
    leer("Comas", 50_000);
    dibujar();
    botones(arbol)
      .find((b) => texto(b.props?.children).includes("Cambiar zona"))
      ?.props?.onClick?.();
    dibujar();
    usarMiUbicacion();
    vi.advanceTimersByTime(ESPERA_PUNTO_MS);
    dibujar();
    expect(pantalla()).toContain("Tu ubicación falla por unos 50 km.");

    guardarZonaElegida("Barranco");
    dibujar();
    botones(arbol)
      .find((b) => texto(b.props?.children).includes("Cambiar zona"))
      ?.props?.onClick?.();
    dibujar();
    expect(pantalla()).not.toContain("Tu ubicación falla");
  });

  it("lo que guarda la propia «Tu zona» sigue igual, con la frase de ubicación aproximada", () => {
    leer("Comas", 3_000, "inactiva");
    s.ubicacion.coordenada = null;
    dibujar();
    usarMiUbicacion();
    leer("Comas", 3_000);
    dibujar();
    expect(guardado.get(CLAVE_ZONA_ELEGIDA)).toBe("Comas");
    expect(pantalla()).toContain("Tomamos el distrito de una ubicación aproximada: puede fallar por unos 3 km.");
  });

  it("si la ubicación tarda, el distrito queda elegido y la tarjeta no se abre sola: se abre al tocar (VS-99)", () => {
    leer("Comas", 20, "inactiva");
    s.ubicacion.coordenada = null;
    dibujar();
    usarMiUbicacion();
    vi.advanceTimersByTime(1_000);
    leer("Comas", 20);
    dibujar();
    expect(guardado.get(CLAVE_ZONA_ELEGIDA)).toBe("Comas");
    expect(pantalla()).toContain("¿En qué distrito vives?");
    expect(pantalla()).toContain("Por tu ubicación elegimos Comas.");
    expect(pantalla()).not.toContain("Tu zona: Comas");

    botones(arbol)
      .find((b) => texto(b.props?.children).includes("Ver mi zona"))
      ?.props?.onClick?.();
    dibujar();
    expect(pantalla()).toContain("Tu zona: Comas");
  });

  it("si otra tarjeta quita el distrito, no se corta el pedido", () => {
    leer("Comas", 50_000);
    dibujar();
    usarMiUbicacion();
    guardarZonaElegida(null);
    dibujar();
    leer("Comas", 20);
    dibujar();
    expect(guardado.get(CLAVE_ZONA_ELEGIDA)).toBe("Comas");
  });
});
