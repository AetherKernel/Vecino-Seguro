import { readFileSync } from "node:fs";
import { isValidElement, type ReactNode } from "react";
import { beforeEach, expect, it, vi } from "vitest";

const recargar = vi.fn();
let estado = "quieto";
vi.mock("./useRecargaSegura", () => ({ useRecargaSegura: () => ({ estado, recargar }) }));
const { BotonReintento } = await import("./BotonReintento");

type Props = { onClick?: () => void; children?: ReactNode; disabled?: boolean; cargando?: boolean; "aria-disabled"?: boolean };
const reintentar = vi.fn();
/** Lo que recibe el botón. */
const boton = (fallos: number, pidiendo?: boolean): Props => {
  const hijos = (BotonReintento({ fallos, reintentar, probando: pidiendo }).props as { children: ReactNode[] }).children;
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

it("mientras se vuelve a pedir la parte, tampoco: es el mismo botón y conserva el foco (V2-086)", () => {
  const pidiendo = boton(1, true);
  expect(pidiendo.children).toBe("Probando…");
  expect(pidiendo["aria-disabled"]).toBe(true);
  expect(pidiendo.disabled ?? pidiendo.cargando).toBeUndefined();
  pidiendo.onClick?.();
  expect(reintentar).not.toHaveBeenCalled();
});

it("al reintentar, el fallo sigue en pantalla hasta que la parte llega (V2-086)", () => {
  const f = readFileSync("src/components/ui/bajoDemanda.tsx", "utf8");
  expect(f).toContain("setIntento((n) => n + 1);");
  expect(f).not.toContain("setFallado(null)");
  expect(f).toContain("probando: fallado < intento");
  // Quien dibuja el fallo pasa el dato al botón: la ficha, el buscador y los dos mapas.
  expect(readFileSync("src/components/reportes/HojaDetalleBajoDemanda.tsx", "utf8").match(/<FalloDelDetalle\s+\{\.\.\.estado\}/g)).toHaveLength(2);
  const mapa = readFileSync("src/components/mapa/MapaReportes.tsx", "utf8");
  expect(mapa).toMatch(/<BotonReintento\s+\{\.\.\.estado\}/);
  expect(mapa).toContain("probando={probando} onReintentar={reintentar}");
});

it("cuando la parte llega, el foco pasa a la región del botón y no a `body` (R-43)", () => {
  const f = readFileSync("src/components/ui/bajoDemanda.tsx", "utf8");
  expect(f).toContain(`document.activeElement?.closest<HTMLElement>('[tabindex="-1"]')`);
  // Solo si el foco se perdió: quien ya está en otra parte de la pantalla no se mueve de ahí.
  expect(f).toContain("if (document.activeElement === document.body) region.current?.focus({ preventScroll: true });");
  // Las regiones: el recuadro del mapa, el panel del detalle y, para el buscador, el contenido.
  expect(readFileSync("src/components/mapa/MapaReportes.tsx", "utf8")).toMatch(/ref=\{recuadro\}\s+tabIndex=\{-1\}/);
  expect(readFileSync("src/components/reportes/HojaDetalleBajoDemanda.tsx", "utf8")).toMatch(/ref=\{panel\}\s+tabIndex=\{-1\}/);
  expect(readFileSync("src/app/layout.tsx", "utf8")).toContain('id="contenido" tabIndex={-1}');
});
