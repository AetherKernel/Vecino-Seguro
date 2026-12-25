import { isValidElement, type ReactElement, type ReactNode } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const celdas: unknown[] = [];
let puesto = 0;
vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  useState: (inicial: unknown) => {
    const i = puesto++;
    if (!(i in celdas)) celdas[i] = inicial;
    return [celdas[i], (v: unknown) => void (celdas[i] = typeof v === "function" ? (v as (n: unknown) => unknown)(celdas[i]) : v)];
  },
  useEffect: () => undefined,
}));
const { CodigoCopiable } = await import("./CodigoCopiable");

type Props = { children?: ReactNode; role?: string; onClick?: () => void };
const nodos = (n: ReactNode): ReactElement<Props>[] =>
  Array.isArray(n) ? (n as ReactNode[]).flatMap(nodos) : isValidElement<Props>(n) ? [n, ...nodos(n.props.children)] : [];
const CODIGO = `0x${"ab".repeat(32)}`;
const dibujar = () => {
  puesto = 0;
  const arbol = nodos(CodigoCopiable({ codigo: CODIGO, nombre: "el código" }));
  const mensaje = arbol.find((n) => n.props.role === "status")!.props.children as ReactElement<Props>;
  return {
    tocar: async () => {
      arbol.find((n) => n.props.onClick)!.props.onClick!();
      await new Promise((r) => setTimeout(r, 0));
    },
    codigo: arbol[1]!.props.children,
    mensaje: mensaje.props.children,
    clave: mensaje.key,
  };
};

beforeEach(() => void (celdas.length = 0));
afterEach(() => vi.unstubAllGlobals());

it("copia el código entero", async () => {
  const writeText = vi.fn(async () => undefined);
  vi.stubGlobal("navigator", { clipboard: { writeText } });
  await dibujar().tocar();
  expect(writeText).toHaveBeenCalledExactlyOnceWith(CODIGO);
  expect(dibujar().mensaje).toBe("Código copiado.");
});

it("si copiar falla dos veces seguidas, el aviso es otro para que el lector de pantalla lo repita", async () => {
  // Sin `navigator.clipboard` el fallo es inmediato: no hay un dibujo entre medio.
  vi.stubGlobal("navigator", {});
  await dibujar().tocar();
  const primero = dibujar();
  expect(primero.codigo).toBe(CODIGO);
  expect(primero.mensaje).toContain("No se pudo copiar solo.");
  await primero.tocar();
  const segundo = dibujar();
  expect(segundo.mensaje).toBe(primero.mensaje);
  expect(segundo.clave).not.toBe(primero.clave);
});
