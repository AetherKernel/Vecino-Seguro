import { afterEach, beforeEach, expect, it, vi } from "vitest";

/** Un solo componente montado: el ref dura entre dibujos y el efecto corre en cada uno. */
const refs: { current: unknown }[] = [];
let puesto = 0;
vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  useRef: (inicial: unknown) => (refs[puesto++] ??= { current: inicial }),
  useEffect: (efecto: () => void) => efecto(),
}));
let activa: unknown = null;
vi.mock("./useSismosOficiales", () => ({
  useSismosOficiales: () => ({ alertaActiva: activa, responder: () => undefined }),
}));
const { AlarmaSismo } = await import("./AlarmaSismo");
const { POLITICA_ALERTA } = await import("@/lib/sismos-oficiales");

const vibrar = vi.fn();
/** Cada lectura del IGP trae un objeto nuevo, aunque el sismo sea el mismo. */
const llega = (id: string | null, haceMs = 0) => {
  activa = id && {
    sismo: { id, magnitud: 5, tipoMagnitud: "ML", ocurridoEn: Date.now() - haceMs, referencia: "x", fuente: "IGP" },
    alerta: { distanciaKm: 10, rumbo: "N" },
    miIntensidad: null,
  };
  puesto = 0;
  AlarmaSismo();
};
const recargarPagina = () => void refs.splice(0);

beforeEach(() => {
  recargarPagina();
  vibrar.mockReset();
  vi.stubGlobal("navigator", { vibrate: vibrar });
});
afterEach(() => vi.unstubAllGlobals());

const conAlmacen = () => {
  const datos = new Map<string, string>();
  vi.stubGlobal("window", {
    sessionStorage: { getItem: (k: string) => datos.get(k) ?? null, setItem: (k: string, v: string) => void datos.set(k, v) },
  });
};
const sinAlmacen = () => {
  const bloqueado = () => {
    throw new Error("bloqueado");
  };
  vi.stubGlobal("window", { sessionStorage: { getItem: bloqueado, setItem: bloqueado } });
};

it.each([
  ["con almacén", conAlmacen],
  ["con el almacén bloqueado", sinAlmacen],
])("%s vibra una vez por sismo, y otra si llega uno distinto", (_caso, preparar) => {
  preparar();
  llega("a");
  llega("a");
  expect(vibrar).toHaveBeenCalledTimes(1);
  llega("b");
  llega("b");
  expect(vibrar).toHaveBeenCalledTimes(2);
  // Si el IGP los alterna en su lista, el primero no vuelve a sonar.
  llega("a");
  expect(vibrar).toHaveBeenCalledTimes(2);
});

it("al volver a Inicio no vibra otra vez por el mismo", () => {
  conAlmacen();
  llega("a");
  recargarPagina();
  llega(null);
  llega("a");
  expect(vibrar).toHaveBeenCalledTimes(1);
});

it("no vibra por un sismo que ya pasó la antigüedad máxima, aunque la lectura vieja lo dé por reciente", () => {
  conAlmacen();
  vi.useFakeTimers();
  try {
    llega("viejo", POLITICA_ALERTA.antiguedadMaximaMs + 1);
    expect(vibrar).not.toHaveBeenCalled();
    llega("justo", POLITICA_ALERTA.antiguedadMaximaMs);
    expect(vibrar).toHaveBeenCalledTimes(1);
  } finally {
    vi.useRealTimers();
  }
});
