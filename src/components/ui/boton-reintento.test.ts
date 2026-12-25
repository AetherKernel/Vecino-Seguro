import { isValidElement, type ReactNode } from "react";
import { beforeEach, expect, it, vi } from "vitest";

const recargar = vi.fn();
let estado = "quieto";
vi.mock("./useRecargaSegura", () => ({ useRecargaSegura: () => ({ estado, recargar }) }));
const { BotonReintento } = await import("./BotonReintento");

type Props = { onClick?: () => void; children?: ReactNode; disabled?: boolean; cargando?: boolean; "aria-disabled"?: boolean };
const reintentar = vi.fn();
/** Lo que recibe el botón. */
const boton = (fallos: number): Props => {
  const hijos = (BotonReintento({ fallos, reintentar }).props as { children: ReactNode[] }).children;
  const hallado = hijos.find((h) => isValidElement<Props>(h) && h.props.onClick);
  return (hallado as { props: Props }).props;
};

beforeEach(() => {
  estado = "quieto";
  recargar.mockReset();
  reintentar.mockReset();
});

it("la primera vez vuelve a pedir la parte; desde el segundo fallo recarga", () => {
  boton(1).onClick?.();
  expect(reintentar).toHaveBeenCalledOnce();
  expect(recargar).not.toHaveBeenCalled();
  boton(2).onClick?.();
  expect(recargar.mock.calls).toEqual([[]]);
  expect(reintentar).toHaveBeenCalledOnce();
});

it("mientras prueba no se apaga, para no soltar el foco, ni responde a otro toque (V2-077)", () => {
  estado = "probando";
  const probando = boton(2);
  expect(probando.children).toBe("Probando…");
  expect(probando["aria-disabled"]).toBe(true);
  expect(probando.disabled ?? probando.cargando).toBeUndefined();
  probando.onClick?.();
  expect(recargar).not.toHaveBeenCalled();
});
