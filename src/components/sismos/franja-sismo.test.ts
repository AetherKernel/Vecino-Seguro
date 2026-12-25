import { isValidElement, type ReactElement, type ReactNode } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

/** Una franja montada: su estado dura entre dibujos y se olvida si React la montaría de nuevo (otra `key`). */
const celdas: unknown[] = [];
let puesto = 0;
let efectos: (() => void)[] = [];
vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  useState: (inicial: unknown) => {
    const i = puesto++;
    if (!(i in celdas)) celdas[i] = inicial;
    return [celdas[i], (v: unknown) => void (celdas[i] = v)];
  },
  useRef: (inicial: unknown) => (celdas[puesto++] ??= { current: inicial }),
  useEffect: () => undefined,
  useLayoutEffect: (efecto: () => void) => void efectos.push(efecto),
}));
let activa: unknown = null;
const responder = vi.fn();
vi.mock("./useSismosOficiales", () => ({ useSismosOficiales: () => ({ alertaActiva: activa, responder }) }));
const { AlarmaSismo } = await import("./AlarmaSismo");

type Props = Record<string, unknown> & { children?: ReactNode; ref?: { current: unknown } };
const nodos = (n: ReactNode): ReactElement<Props>[] => {
  if (Array.isArray(n)) return (n as ReactNode[]).flatMap(nodos);
  return isValidElement<Props>(n) ? [n, ...nodos(n.props.children)] : [];
};
const texto = (n: ReactNode): string =>
  Array.isArray(n) ? (n as ReactNode[]).map(texto).join("") : isValidElement<Props>(n) ? texto(n.props.children) : typeof n === "string" || typeof n === "number" ? String(n) : "";

let clave: string | null = null;
let altoEnPantalla = 0;
let focoDentro = false;
let alGirar: () => void = () => undefined;
const enfocar = vi.fn();
const dibujar = (): ReactElement<Props>[] => {
  let arbol: ReactElement<Props>[] = [];
  // Dos vueltas: lo que cambia un efecto se vuelve a dibujar antes de pintar.
  for (let vuelta = 0; vuelta < 2; vuelta += 1) {
    puesto = 100;
    const franja = AlarmaSismo() as unknown as ReactElement<never>;
    if (franja.key !== clave) celdas.length = 0;
    clave = franja.key;
    puesto = 0;
    efectos = [];
    arbol = nodos((franja.type as (p: never) => ReactNode)(franja.props));
    for (const { type, props } of arbol)
      if (props.ref)
        props.ref.current = type === "button" ? { focus: enfocar } : { get offsetHeight() { return altoEnPantalla; }, contains: () => focoDentro };
    efectos.forEach((e) => e());
  }
  return arbol;
};
const llega = (id: string, miIntensidad: string | null = null) => {
  activa = {
    sismo: { id, magnitud: 5.2, tipoMagnitud: "ML", ocurridoEn: Date.now() - 12 * 60_000, referencia: "x", fuente: "IGP" },
    alerta: { distanciaKm: 10, rumbo: "N" },
    miIntensidad,
  };
  return dibujar();
};
const franjaDe = (a: ReactElement<Props>[]) => a.find((n) => "aria-expanded" in n.props)!.props;
const detalle = (a: ReactElement<Props>[]) => a.find((n) => n.props.id === "detalle-alarma")!.props;
const minimo = (a: ReactElement<Props>[]) => (a[0]?.props.style as { minHeight?: number } | undefined)?.minHeight;
const tocar = (props: Props, detail = 1) => (props.onClick as (e: unknown) => void)({ detail });
const nivel = (a: ReactElement<Props>[], t: string) => a.find((n) => n.type === "button" && texto(n) === t)!.props;

beforeEach(() => {
  celdas.length = 0;
  clave = null;
  altoEnPantalla = 0;
  focoDentro = false;
  enfocar.mockReset();
  responder.mockReset();
  vi.stubGlobal("document", { activeElement: null });
  vi.stubGlobal("window", { addEventListener: (_: string, f: () => void) => (alGirar = f), removeEventListener: () => undefined });
});
afterEach(() => vi.unstubAllGlobals());

const abrir = (id: string) => {
  tocar(franjaDe(llega(id)));
  altoEnPantalla = 300;
  const abierta = dibujar();
  expect(detalle(abierta).hidden).toBe(false);
  return abierta;
};

it("cerrada nombra al IGP y no muestra los niveles", () => {
  const cerrada = llega("a");
  expect(texto(cerrada.find((n) => "aria-expanded" in n.props))).toContain("Sismo de 5.2 · IGP · hace 12 min");
  expect(detalle(cerrada).hidden).toBe(true);
  expect(minimo(cerrada)).toBeUndefined();
});

it("si llega otro sismo con la franja abierta, sale cerrado y «Reportar» no sube (V2-079)", () => {
  abrir("a");
  focoDentro = true;
  const replica = llega("b");
  expect(franjaDe(replica)["aria-expanded"]).toBe(false);
  expect(detalle(replica).hidden).toBe(true);
  expect(minimo(replica)).toBe(300);
  expect(enfocar).toHaveBeenCalledOnce();
  // Volver al primero tampoco la reabre.
  expect(detalle(llega("a")).hidden).toBe(true);
});

it("si se giró el teléfono con la franja abierta, guarda el alto nuevo", () => {
  abrir("a");
  altoEnPantalla = 180;
  alGirar();
  altoEnPantalla = 60;
  expect(minimo(llega("b"))).toBe(180);
});

it("el mismo sismo leído otra vez no cierra la franja", () => {
  abrir("a");
  expect(detalle(llega("a")).hidden).toBe(false);
});

it("al responder conserva el alto y lleva el foco a la franja; al tocarla otra vez lo suelta", () => {
  const abierta = abrir("a");
  tocar(nivel(abierta, "Moderado"));
  expect(responder).toHaveBeenCalledExactlyOnceWith("a", "moderado");
  expect(enfocar).toHaveBeenCalledExactlyOnceWith({ preventScroll: true });
  altoEnPantalla = 200;
  const respondida = llega("a", "moderado");
  expect(minimo(respondida)).toBe(300);
  expect(detalle(respondida).hidden).toBe(false);
  tocar(franjaDe(respondida));
  expect(minimo(dibujar())).toBeUndefined();
});

it("con teclado la vista también va a la franja", () => {
  tocar(nivel(abrir("a"), "Moderado"), 0);
  expect(enfocar).toHaveBeenCalledExactlyOnceWith({ preventScroll: false });
});
