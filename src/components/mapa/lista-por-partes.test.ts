import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { textoVerMas, topeConFila } from "@/lib/mapa/partes";
import { ListaPorPartes } from "./ListaPorPartes";

const pintar = (n: number) =>
  renderToStaticMarkup(
    createElement(ListaPorPartes<{ id: string }>, {
      elementos: Array.from({ length: n }, (_, i) => ({ id: `a${i}` })),
      porParte: 10,
      dibujar: (e: { id: string }) => e.id,
    }),
  );
const leer = (ruta: string) => readFileSync(new URL(ruta, import.meta.url), "utf8");

describe("lista del mapa por partes (V2-056)", () => {
  it("de 500 avisos pinta 10 y dice cuántos quedan", () => {
    const html = pintar(500);
    expect(html.match(/<li/g)).toHaveLength(10);
    expect(html).toContain("Ver 10 más (quedan 490)");
  });

  it("si caben todos no hay botón", () => {
    expect(pintar(10)).not.toContain("<button");
    expect(textoVerMas(10, 10, 10)).toBeNull();
    expect(textoVerMas(3, 10, 10)).toBeNull();
    expect(textoVerMas(13, 10, 10)).toBe("Ver 3 más");
  });

  it("para mostrar una fila de más abajo se abren partes enteras, y nunca se cierra ninguna", () => {
    expect(topeConFila(10, 0, 10)).toBe(10);
    expect(topeConFila(10, 9, 10)).toBe(10);
    expect(topeConFila(10, 10, 10)).toBe(20);
    expect(topeConFila(10, 137, 10)).toBe(140);
    expect(topeConFila(30, 4, 10)).toBe(30);
    // El aviso no está en la lista (otro filtro): no se abre nada.
    expect(topeConFila(10, -1, 10)).toBe(10);
  });

  it("la pantalla no pinta ninguna lista entera y los sismos tienen su propia vista", () => {
    const f = leer("./MapaReportes.tsx");
    expect(f).not.toMatch(/\{visibles\.map|sismos\.slice/);
    expect(f.match(/<ListaPorPartes/g)).toHaveLength(2);
    expect(f).toContain("porParte={AVISOS_POR_PARTE}");
    expect(f).toContain("porParte={SISMOS_POR_PARTE}");
    expect(f).toContain('etiqueta="Qué lista ver"');
    // Otro filtro vuelve a empezar por los primeros.
    expect(f).toContain("reinicio={`${filtro}-${rango}-${claveDeOrden(desde)}`}");
    expect(leer("./ListaPorPartes.tsx")).toContain("parte.reinicio === reinicio ? parte.tope : porParte");
  });
});
