import { type EffectCallback, type ReactNode } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { TarjetaSismo } from "./ListaSismos";

/** VS-99: la ubicación puede llegar cuando la persona ya está en otra parte. Ni la página ni la tarjeta se mueven. */
const s = vi.hoisted(() => ({
  celdas: [] as unknown[],
  indice: 0,
  efectos: [] as (() => void)[],
  sucio: false,
  ubicacion: { estado: "inactiva", solicitar: () => {} },
}));

// Sin DOM, React no corre efectos ni guarda el estado entre dibujos: estos ganchos lo hacen.
vi.mock("react", async (original) => {
  const celda = <T>(inicial: () => T): [number, T] => {
    const i = s.indice++;
    if (!(i in s.celdas)) s.celdas[i] = inicial();
    return [i, s.celdas[i] as T];
  };
  const efecto = (f: EffectCallback, deps: unknown[]) => {
    const [i, antes] = celda<{ deps?: unknown[] }>(() => ({}));
    if (antes.deps && deps.every((d, k) => Object.is(d, antes.deps?.[k]))) return;
    s.efectos.push(() => {
      s.celdas[i] = { deps };
      f();
    });
  };
  return {
    ...(await original<typeof import("react")>()),
    useState: (inicial: unknown) => {
      const [i, valor] = celda(() => inicial);
      return [
        valor,
        (nuevo: unknown) => {
          if (Object.is(nuevo, s.celdas[i])) return;
          s.celdas[i] = nuevo;
          s.sucio = true;
        },
      ];
    },
    useRef: (inicial: unknown) => celda(() => ({ current: inicial }))[1],
    useEffect: efecto,
    useLayoutEffect: efecto,
  };
});
vi.mock("@/components/proveedores/UbicacionProvider", () => ({ useUbicacion: () => s.ubicacion }));
vi.mock("@/components/ubicacion/usePasosDeUbicacion", () => ({ usePasosDeUbicacion: () => "Ábrelo en los ajustes." }));

interface Nodo {
  type?: unknown;
  props?: { children?: ReactNode; className?: string; role?: string; ref?: { current: unknown }; onClick?: () => void };
}
const nodos = (n: unknown): Nodo[] =>
  Array.isArray(n) ? n.flatMap(nodos) : n && typeof n === "object" ? [n as Nodo, ...nodos((n as Nodo).props?.children)] : [];
const texto = (n: unknown): string =>
  typeof n === "string" || typeof n === "number" ? String(n) : Array.isArray(n) ? n.map(texto).join("") : n && typeof n === "object" ? texto((n as Nodo).props?.children) : "";

const entrada = (distanciaKm: number | null) =>
  ({
    sismo: { id: "a", magnitud: 5.2, tipoMagnitud: "ML", ocurridoEn: 0, profundidadKm: 40, referencia: "x", intensidadMaxima: null, fuente: "IGP" },
    alerta: { alertar: false, distanciaKm, rumbo: distanciaKm === null ? null : "SO" },
    miIntensidad: null,
  }) as unknown as Parameters<typeof TarjetaSismo>[0]["entrada"];

const boton = { tope: 100, focus: vi.fn(), getBoundingClientRect: () => ({ top: boton.tope, bottom: boton.tope + 52 }) };
const dato = { focus: vi.fn() };
const otro = {};
const documento = { activeElement: {} as unknown, body: {} };
let Distancia: (p: object) => unknown;
let arbol: Nodo[];

function dibujar(distanciaKm: number | null) {
  do {
    s.indice = 0;
    s.sucio = false;
    arbol = nodos(Distancia(entrada(distanciaKm)));
    for (const n of arbol) if (n.props?.ref) n.props.ref.current = n.type === "button" ? boton : dato;
    for (const f of s.efectos.splice(0)) f();
  } while (s.sucio);
}
const elBoton = () => arbol.find((n) => n.type === "button");
const voz = () => arbol.filter((n) => n.props?.role === "status").map(texto).join("");
const tocar = () => {
  elBoton()?.props?.onClick?.();
  s.ubicacion.estado = "buscando";
  dibujar(null);
};

beforeEach(() => {
  vi.stubGlobal("window", { innerHeight: 640 });
  vi.stubGlobal("document", documento);
  boton.tope = 100;
  documento.activeElement = boton;
  s.ubicacion.estado = "inactiva";
  s.indice = 0;
  s.celdas = [];
  const tarjeta = TarjetaSismo({ entrada: entrada(null), mapa: { totalRespuestas: 0, zonas: [] } as never, onResponder: () => {} });
  Distancia = nodos(tarjeta).find((n) => typeof n.type === "function" && n.type.name === "Distancia")?.type as typeof Distancia;
  Object.assign(s, { celdas: [], efectos: [] });
  dibujar(null);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it("si el botón sigue a la vista y con el foco, el foco pasa a la distancia sin mover la página", () => {
  tocar();
  dibujar(42);
  expect(dato.focus.mock.calls).toEqual([[{ preventScroll: true }]]);
  // El foco ya la lee: la línea de estado no la repite.
  expect(voz()).toBe("");
});

it("si la persona ya se fue, no se toca el foco y la distancia se lee igual", () => {
  for (const [nombre, prepara] of [
    ["deslizó hacia abajo", () => (boton.tope = -900)],
    ["deslizó hacia arriba", () => (boton.tope = 900)],
    ["está en otro control", () => (documento.activeElement = otro)],
  ] as const) {
    Object.assign(s, { celdas: [], efectos: [] });
    boton.tope = 100;
    documento.activeElement = boton;
    dibujar(null);
    tocar();
    prepara();
    dibujar(42);
    expect(dato.focus, nombre).not.toHaveBeenCalled();
    expect(voz(), nombre).toBe("A 42 km de ti, hacia el SO");
  }
});

it("en las tarjetas que no se tocaron no se anuncia nada", () => {
  dibujar(42);
  expect(voz()).toBe("");
});

it("la distancia, el fallo y el permiso dado después ocupan un sitio ya guardado", () => {
  tocar();
  s.ubicacion.estado = "error";
  dibujar(null);
  const textos = elBoton();
  expect(texto(textos)).toContain("Activa tu ubicación para saber");
  expect(texto(textos)).toContain("No pudimos saber dónde estás.");
  expect(voz()).toContain("No pudimos saber dónde estás.");

  s.ubicacion.estado = "denegada";
  dibujar(null);
  expect(voz()).toContain("El permiso de ubicación está bloqueado.");

  s.ubicacion.estado = "lista";
  dibujar(42);
  expect(elBoton()?.props?.className).toContain("invisible");
  const explicacion = arbol.find((n) => n.type === "p" && texto(n).includes("bloqueado"));
  expect(explicacion?.props?.className).toContain("invisible");
});

it("si al abrir ya se sabe la distancia, no se guarda el sitio del botón", () => {
  Object.assign(s, { celdas: [], efectos: [] });
  dibujar(42);
  expect(elBoton()).toBeUndefined();
});
