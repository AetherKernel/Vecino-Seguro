import { readFileSync } from "node:fs";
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
let lectura = 0;
vi.mock("./useSismosOficiales", () => ({
  useSismosOficiales: () => ({ alertaActiva: activa, ahora: lectura, responder: () => undefined }),
}));
const { AlarmaSismo } = await import("./AlarmaSismo");
const { POLITICA_ALERTA } = await import("@/lib/sismos-oficiales");
const { CLAVE_SISMOS_ALARMADOS } = await import("@/lib/sismos-alarmados");
const { guardarRespuesta } = await import("@/lib/sismos-repositorio");

/** Lo que contesta el navegador: `false` si la persona todavía no tocó la página. */
const vibrar = vi.fn<(patron: number[]) => boolean>();
const dibujar = (id: string | null, haceMs: number, miIntensidad: string | null) => {
  activa = id && {
    sismo: { id, magnitud: 5, tipoMagnitud: "ML", ocurridoEn: Date.now() - haceMs, referencia: "x", fuente: "IGP" },
    alerta: { distanciaKm: 10, rumbo: "N" },
    miIntensidad,
  };
  puesto = 0;
  AlarmaSismo();
};
/** Cada lectura del IGP trae un objeto nuevo, aunque el sismo sea el mismo. */
const llega = (id: string | null, haceMs = 0) => {
  lectura += 1;
  dibujar(id, haceMs, null);
};
/** La alerta cambia sin otra lectura: la persona se movió o respondió. */
const cambiaSinLeer = (id: string, miIntensidad: string | null = null) => dibujar(id, 0, miIntensidad);
const recargarPagina = () => void refs.splice(0);

beforeEach(() => {
  recargarPagina();
  vibrar.mockReset().mockReturnValue(true);
  vi.stubGlobal("navigator", { vibrate: vibrar });
});
afterEach(() => vi.unstubAllGlobals());

const almacen = () => {
  const datos = new Map<string, string>();
  return {
    getItem: (k: string) => datos.get(k) ?? null,
    setItem: (k: string, v: string) => void datos.set(k, v),
    removeItem: (k: string) => void datos.delete(k),
  };
};
const conAlmacen = () => void vi.stubGlobal("window", { localStorage: almacen() });
const sinAlmacen = () => {
  const bloqueado = () => {
    throw new Error("bloqueado");
  };
  vi.stubGlobal("window", { localStorage: { getItem: bloqueado, setItem: bloqueado, removeItem: bloqueado } });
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

it("aunque sessionStorage vuelva con una copia vieja, no vibra otra vez (VS-85)", () => {
  // Lo que entrega Chrome al volver de otro sitio: lo escrito en la página anterior no está.
  vi.stubGlobal("window", {
    localStorage: almacen(),
    sessionStorage: { getItem: () => null, setItem: () => undefined, removeItem: () => undefined },
  });
  llega("a");
  recargarPagina();
  llega("a");
  expect(vibrar).toHaveBeenCalledTimes(1);
});

it.each([
  ["con almacén", conAlmacen],
  ["con el almacén bloqueado", sinAlmacen],
])("%s, si el navegador no deja vibrar lo intenta en la lectura siguiente, y una vez que vibró ya no (V2-184)", (_caso, preparar) => {
  preparar();
  vibrar.mockReturnValue(false);
  llega("a");
  llega("a");
  expect(vibrar).toHaveBeenCalledTimes(2);
  vibrar.mockReturnValue(true);
  llega("a");
  expect(vibrar).toHaveBeenCalledTimes(3);
  llega("a");
  expect(vibrar).toHaveBeenCalledTimes(3);
});

it("rechazada al abrir Inicio, vibra al volver a Inicio, y solo esa vez (V2-184)", () => {
  conAlmacen();
  vibrar.mockReturnValueOnce(false);
  llega("a");
  expect(window.localStorage.getItem(CLAVE_SISMOS_ALARMADOS)).toBeNull();
  // Los sismos ya leídos pasan de una pantalla a la otra: es la misma lectura.
  recargarPagina();
  cambiaSinLeer("a");
  expect(vibrar).toHaveBeenCalledTimes(2);
  recargarPagina();
  llega("a");
  expect(vibrar).toHaveBeenCalledTimes(2);
});

it("tras un rechazo no vibra al tocar: ni al responder ni porque la persona se movió", () => {
  conAlmacen();
  vibrar.mockReturnValueOnce(false);
  llega("a");
  cambiaSinLeer("a");
  cambiaSinLeer("a", "fuerte");
  expect(vibrar).toHaveBeenCalledTimes(1);
  // Otro sismo que ahora le toca sí suena en el momento.
  cambiaSinLeer("b");
  expect(vibrar).toHaveBeenCalledTimes(2);
});

it("a quien ya dijo cómo lo sintió no le vibra después, tampoco al volver a Inicio", () => {
  conAlmacen();
  vibrar.mockReturnValueOnce(false);
  llega("a");
  guardarRespuesta({ sismoId: "a", intensidad: "fuerte", zonaId: "z", zonaNombre: "x", respondidoEn: 0 });
  llega("a");
  recargarPagina();
  llega("a");
  expect(vibrar).toHaveBeenCalledTimes(1);
  llega("b");
  expect(vibrar).toHaveBeenCalledTimes(2);
});

it("sin `vibrate`, como en Safari, no falla ni anota nada", () => {
  conAlmacen();
  vi.stubGlobal("navigator", {});
  llega("a");
  llega("a");
  expect(window.localStorage.getItem(CLAVE_SISMOS_ALARMADOS)).toBeNull();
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

it("la franja llega tarde sin mover Inicio: su hueco está desde el principio y encima de «Reportar» (V2-079)", () => {
  const leer = (ruta: string) => readFileSync(new URL(ruta, import.meta.url), "utf8");
  const inicio = leer("../../app/page.tsx");
  expect(inicio).toMatch(/grid \*:col-start-1 \*:row-start-1[\s\S]*<HuecoDeLaAlarma \/>\s*<AlarmaSismo \/>/);
  expect(inicio.indexOf("<AlarmaSismo />")).toBeLessThan(inicio.indexOf("Reportar un aviso"));
  const franja = leer("./AlarmaSismo.tsx");
  // Mismas medidas en los dos, y los niveles escondidos hasta que la persona abre la franja.
  for (const medida of ["FRANJA", "PRIMERA_LINEA", "SEGUNDA_LINEA"])
    expect(franja.match(new RegExp(`\\b${medida}\\b`, "g")), medida).toHaveLength(3);
  expect(franja).toMatch(/hidden=\{!abierta\}[\s\S]*NIVELES_INTENSIDAD\.map/);
  // El hueco no se ve ni se lee, y la presentación se esconde solo mientras hay franja.
  expect(franja).toMatch(/function HuecoDeLaAlarma[\s\S]{0,80}<div aria-hidden="true" className="invisible border">/);
  expect(inicio).toMatch(/<div className="group\/alarma [^"]*">\s*<p className="[^"]*group-has-\[\[data-alarma\]\]\/alarma:invisible"/);
  expect(franja).toContain('data-alarma=""');
  // Los dos nombran al IGP: si no, el hueco mediría menos que la franja.
  expect(franja).toContain("Sismo de 8.8 · IGP · hace un momento");
  expect(franja).toContain("Sismo de {sismo.magnitud.toFixed(1)} · {sismo.fuente} · {tiempoRelativo(");
});
