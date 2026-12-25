import { isValidElement, type ReactNode } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const refugio = { focus: vi.fn() };
const boton = { focus: vi.fn(), closest: vi.fn(() => refugio) };
vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  useEffect: (efecto: () => void) => efecto(),
  useRef: () => ({ current: boton }),
}));
const recargar = vi.fn();
let estado = "quieto";
vi.mock("./useRecargaSegura", () => ({ useRecargaSegura: () => ({ estado, recargar }) }));
const { BotonReintento } = await import("./BotonReintento");

type Props = { onClick?: () => void; children?: ReactNode; disabled?: boolean; cargando?: boolean; "aria-disabled"?: boolean };
const reintentar = vi.fn();
/** Montarlo: corre su efecto y devuelve lo que recibe el botón. */
const montar = (fallos: number): Props => {
  const hijos = (BotonReintento({ fallos, reintentar }).props as { children: ReactNode[] }).children;
  const hallado = hijos.find((h) => isValidElement<Props>(h) && h.props.onClick);
  return (hallado as { props: Props }).props;
};
const enfocado = (activeElement: unknown) =>
  vi.stubGlobal("document", { activeElement, body: {}, getElementById: () => null });

beforeEach(() => {
  vi.useFakeTimers();
  estado = "quieto";
  enfocado(null);
  montar(1); // olvida el reintento de la prueba anterior
  for (const f of [refugio.focus, boton.focus, recargar, reintentar]) f.mockReset();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("al reintentar el foco espera cerca, y si vuelve a fallar regresa al botón (V2-077)", () => {
  montar(1).onClick?.();
  expect(boton.closest).toHaveBeenCalledWith('[tabindex="-1"]');
  expect(refugio.focus).toHaveBeenCalledOnce();
  expect(reintentar).toHaveBeenCalledOnce();
  expect(boton.focus).not.toHaveBeenCalled();
  enfocado(refugio);
  montar(2);
  expect(boton.focus).toHaveBeenCalledOnce();
});

it("no quita el foco si la persona siguió con otra cosa, ni al fallar por primera vez", () => {
  montar(1).onClick?.();
  enfocado({ otro: "control" });
  montar(2);
  expect(boton.focus).not.toHaveBeenCalled();
  enfocado(null);
  montar(1);
  expect(boton.focus).not.toHaveBeenCalled();
});

it("si el fallo llega mucho después, tampoco", () => {
  montar(1).onClick?.();
  vi.advanceTimersByTime(60_000);
  montar(2);
  expect(boton.focus).not.toHaveBeenCalled();
});

it("desde el segundo fallo recarga; mientras prueba no se apaga ni responde", () => {
  montar(2).onClick?.();
  expect(recargar.mock.calls).toEqual([[]]);
  expect(reintentar).not.toHaveBeenCalled();
  estado = "probando";
  const probando = montar(2);
  expect(probando["aria-disabled"]).toBe(true);
  expect(probando.disabled ?? probando.cargando).toBeUndefined();
  probando.onClick?.();
  expect(recargar).toHaveBeenCalledOnce();
});
