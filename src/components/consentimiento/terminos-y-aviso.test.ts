import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { Reporte } from "@/lib/tipos";

const caso = { falta: true, ruta: "/mapa" };
vi.mock("next/navigation", () => ({ usePathname: () => caso.ruta }));
vi.mock("@/components/proveedores/AppProvider", () => ({ useApp: () => ({ faltaConsentimiento: caso.falta }) }));
vi.mock("@/components/ui/bajoDemanda", () => ({ bajoDemanda: () => () => "LA FICHA" }));
const { DetalleEnPanel, HojaDetalle } = await import("@/components/reportes/HojaDetalleBajoDemanda");

const reporte = { id: "aviso-1", categoria: "infraestructura", zonaNombre: "Lince" } as unknown as Reporte;
const nada = () => undefined;
const dibujar = (cambio: Partial<typeof caso>) => {
  Object.assign(caso, { falta: true, ruta: "/mapa" }, cambio);
  return [
    renderToStaticMarkup(createElement(HojaDetalle, { reporte, onCerrar: nada })),
    renderToStaticMarkup(createElement(DetalleEnPanel, { reporte, onCerrar: nada, onIr: nada })),
  ];
};
const leer = (ruta: string) => readFileSync(new URL(ruta, import.meta.url), "utf8");

describe("la ficha de un aviso espera a que se acepten los Términos (V2-149)", () => {
  it("con los Términos a la vista no se dibuja, ni como hoja ni como panel", () => {
    expect(dibujar({})).toEqual(["", ""]);
  });

  it("al aceptarlos se abre sola con el mismo aviso", () => {
    for (const html of dibujar({ falta: false })) expect(html).toContain("LA FICHA");
  });

  it("en las páginas que se leen sin aceptar no estorba", () => {
    for (const html of dibujar({ ruta: "/borrar-cuenta" })) expect(html).toContain("LA FICHA");
  });

  it("el mapa sube a la vista cuando se abre la ficha, no mientras lo tapan los Términos", () => {
    const mapa = leer("../mapa/MapaReportes.tsx");
    expect(mapa).toContain("const abierta = aMedias && seleccionado !== null && !enTerminos;");
    expect(mapa).toContain("}, [aMedias, enTerminos, seleccionado]);");
  });

  it("al aceptar, la pantalla empieza arriba; en la limpieza, para no deshacer lo que mueva la ficha (V2-151)", () => {
    expect(leer("./PuertaConsentimiento.tsx")).toMatch(/arriba\(\);\s*return arriba;\s*\}, \[oculto\]\);/);
  });
});
