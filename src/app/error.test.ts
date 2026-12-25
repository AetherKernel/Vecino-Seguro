import { isValidElement, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** `ErrorApp` se llama como función: los efectos corren y se pueden tocar sus botones. */
const enfocarBoton = vi.fn();
vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  useEffect: (efecto: () => void) => efecto(),
  useRef: () => ({ current: { focus: enfocarBoton } }),
}));
const recargar = vi.fn();
let estado = "quieto";
vi.mock("@/components/ui/useRecargaSegura", () => ({ useRecargaSegura: () => ({ estado, recargar }) }));
const { default: ErrorApp } = await import("./error");

const deDescarga = () => Object.assign(new Error("Loading chunk 123 failed."), { name: "ChunkLoadError" });
const otro = () => new TypeError("Cannot read properties of undefined");

type Props = { onClick?: (e: unknown) => void; children?: ReactNode; disabled?: boolean; "aria-disabled"?: boolean };
const reset = vi.fn();
const enfocarContenido = vi.fn();
const buscar = (nodo: ReactNode, texto: string): Props | null => {
  if (Array.isArray(nodo)) {
    for (const hijo of nodo as ReactNode[]) {
      const hallado = buscar(hijo, texto);
      if (hallado) return hallado;
    }
    return null;
  }
  if (!isValidElement<Props>(nodo)) return null;
  if (nodo.props.onClick && nodo.props.children === texto) return nodo.props;
  return buscar(nodo.props.children, texto);
};
const boton = (error: Error, texto: string) => {
  const props = buscar(ErrorApp({ error, reset }), texto);
  if (!props) throw new Error(`falta «${texto}»`);
  return props;
};
const toque = (extra = {}) => ({ preventDefault: vi.fn(), ...extra });

let reloj = Date.now();

beforeEach(() => {
  vi.useFakeTimers();
  // Lejos del reintento de la prueba anterior: `error.tsx` lo recuerda fuera del componente.
  vi.setSystemTime((reloj += 60_000));
  for (const f of [recargar, reset, enfocarBoton, enfocarContenido]) f.mockReset();
  estado = "quieto";
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  vi.stubGlobal("document", { getElementById: (id: string) => (id === "contenido" ? { focus: enfocarContenido } : null) });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("los botones de la pantalla de error", () => {
  it("no recarga por su cuenta, aunque el fallo vuelva después de recargar", () => {
    for (let i = 0; i < 3; i += 1) ErrorApp({ error: deDescarga(), reset });
    expect(recargar).not.toHaveBeenCalled();
  });

  it("si faltó un archivo de la app, los dos recargan de verdad", () => {
    boton(deDescarga(), "Reintentar").onClick?.(toque());
    expect(recargar.mock.calls).toEqual([[]]);
    expect(reset).not.toHaveBeenCalled();
    expect(enfocarContenido).not.toHaveBeenCalled();

    const inicio = toque();
    boton(deDescarga(), "Ir al inicio").onClick?.(inicio);
    expect(inicio.preventDefault).toHaveBeenCalledOnce();
    expect(recargar.mock.calls).toEqual([[], ["/"]]);
  });

  it("con cualquier otro error «Reintentar» repite sin recargar, y «Ir al inicio» recarga igual", () => {
    boton(otro(), "Reintentar").onClick?.(toque());
    expect(reset).toHaveBeenCalledOnce();
    expect(recargar).not.toHaveBeenCalled();
    boton(otro(), "Ir al inicio").onClick?.(toque());
    expect(recargar.mock.calls).toEqual([["/"]]);
  });

  it("«Ir al inicio» en otra pestaña lo deja al navegador", () => {
    const inicio = toque({ ctrlKey: true });
    boton(otro(), "Ir al inicio").onClick?.(inicio);
    expect(inicio.preventDefault).not.toHaveBeenCalled();
    expect(recargar).not.toHaveBeenCalled();
  });

  it("al reintentar el foco va al contenido, y si vuelve a fallar regresa al botón (V2-077)", () => {
    const { onClick } = boton(otro(), "Reintentar");
    expect(enfocarBoton).not.toHaveBeenCalled();
    onClick?.(toque());
    expect(enfocarContenido).toHaveBeenCalledOnce();
    ErrorApp({ error: otro(), reset });
    expect(enfocarBoton).toHaveBeenCalledOnce();
  });

  it("mientras comprueba la red no se puede tocar otra vez, sin apagarse", () => {
    estado = "probando";
    const probando = boton(deDescarga(), "Probando…");
    expect(probando["aria-disabled"]).toBe(true);
    expect(probando.disabled).toBeUndefined();
    probando.onClick?.(toque());
    expect(recargar).not.toHaveBeenCalled();
  });

  it("dice que pudo ser una versión nueva, no solo la conexión", () => {
    const textos = JSON.stringify(ErrorApp({ error: deDescarga(), reset }));
    expect(textos).toContain("Puede que la app se haya actualizado o que fallara la conexión.");
    expect(textos).toContain("Tus reportes siguen guardados.");
  });
});
