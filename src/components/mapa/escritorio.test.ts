import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const leer = (ruta: string) => readFileSync(new URL(ruta, import.meta.url), "utf8");

describe("mapa y lista lado a lado desde 1024 px (V2-057, B11)", () => {
  const mapa = leer("./MapaReportes.tsx");
  const layout = leer("../../app/layout.tsx");

  it("dos columnas desde 1024 y un panel más ancho desde 1440", () => {
    expect(mapa).toContain("lg:grid-cols-[minmax(0,1fr)_22rem]");
    expect(mapa).toContain("min-[90rem]:grid-cols-[minmax(0,1fr)_28rem]");
    expect(leer("./useEscritorio.ts")).toContain('"(min-width: 64rem)"');
  });

  it("solo la pantalla marcada ocupa todo el ancho, y pone ella el pie legal", () => {
    expect(mapa).toContain('data-pantalla-ancha=""');
    expect(mapa).toContain("<PieLegal />");
    expect(layout).toContain("lg:has-[[data-pantalla-ancha]]:max-w-none");
    expect(layout).toContain("lg:group-has-[[data-pantalla-ancha]]/columna:hidden");
  });

  it("el detalle se abre en el panel, y lo que tapa no se puede tocar ni recorrer", () => {
    expect(mapa).toMatch(/escritorio \? \(\s*<DetalleEnPanel/);
    expect(mapa.match(/inert=\{tapado\}/g)).toHaveLength(2);
    const detalle = leer("../reportes/HojaDetalleBajoDemanda.tsx");
    expect(detalle).toContain('e.key === "Escape"');
    expect(detalle).toContain("focoAlCerrar(origen.current, contenido)");
  });

  it("ningún texto dice que la lista está debajo: en escritorio está al lado", () => {
    expect(mapa).not.toMatch(/aquí abajo|debajo del mapa\./);
  });
});
