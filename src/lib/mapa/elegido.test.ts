import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ESTILOS_INCLUIDOS } from "@/lib/estilos/catalogo";
import { razonContraste } from "@/lib/estilos/contraste";
import { distanciaMetros, truncarCoordenada } from "@/lib/geo";
import { opacidadConElegido, RADIO_APROXIMADO_M } from "./elegido";
import { paletaMapa } from "./paleta";
import { crearRelevo, SIN_AVISOS } from "./relevo";

const leer = (ruta: string) => readFileSync(join(process.cwd(), ruta), "utf8");

describe("el aviso abierto se reconoce y dice que el lugar es aproximado (VS-26)", () => {
  it("el círculo alcanza a cualquier lugar de Lima que se redondee a ese punto", () => {
    let peor = 0;
    for (const lat of [-11.6, -12.05, -12.45])
      for (const [a, b] of [[0.0005, 0.0005], [-0.0005, -0.0005], [0.0005, -0.0005], [0.0004, 0.0001]] as const) {
        const real = { lat: lat + a * 0.999, lng: -77.03 + b * 0.999 };
        peor = Math.max(peor, distanciaMetros(real, truncarCoordenada(real)));
      }
    expect(peor).toBeGreaterThan(70);
    expect(peor).toBeLessThanOrEqual(RADIO_APROXIMADO_M);
  });

  it("los demás se atenúan solo con uno abierto, y en Alto contraste no", () => {
    expect(opacidadConElegido("r1", "normal")).toEqual(["case", ["==", ["get", "id"], "r1"], 1, 0.45]);
    expect(opacidadConElegido(null, "normal")).toBe(1);
    expect(opacidadConElegido("r1", "alto")).toBe(1);
  });

  it("su aro contrasta 3:1 o más con el mapa en los cinco estilos, y solo lo lleva el elegido", () => {
    for (const e of ESTILOS_INCLUIDOS) {
      const p = paletaMapa(e);
      for (const suelo of [p.fondo, p.agua, p.parque])
        expect(razonContraste(e.colores.texto, suelo), `${e.id} ${suelo}`).toBeGreaterThanOrEqual(3);
    }
    const css = leer("src/app/globals.css");
    expect(css).toMatch(/\.punto-elegido::after \{[^}]*inset 0 0 0 calc\(3px \/ 1\.36\) var\(--color-texto\),/);
    expect(css).not.toMatch(/\.marcador-reporte[^{]*::after/);
  });

  it("la ficha lo dice junto al distrito", () => {
    expect(leer("src/components/reportes/HojaDetalle.tsx")).toContain("{reporte.zonaNombre} · lugar aproximado · ");
  });

  it("al cambiar de filtro con un aviso abierto, los que entran llegan ya atenuados", async () => {
    const puestas: Record<string, unknown> = {};
    const mapa = {
      getSource: () => ({ setData: () => undefined }),
      isSourceLoaded: () => true,
      once: async () => undefined,
      setPaintProperty: (capa: string, propiedad: string, valor: unknown) =>
        void (puestas[`${capa}.${propiedad}`] = valor),
    } as unknown as Parameters<typeof crearRelevo>[0];
    const relevo = crearRelevo(mapa, SIN_AVISOS);
    const atenuada = opacidadConElegido("r1", "normal") as Parameters<typeof relevo.atenuar>[0];

    relevo.atenuar(atenuada, 0);
    expect(puestas["avisos-a-puntos.icon-opacity"]).toEqual(atenuada);
    await relevo.cambiar({ type: "FeatureCollection", features: [] }, 0);
    expect(puestas["avisos-b-puntos.icon-opacity"]).toEqual(atenuada);
    expect(puestas["avisos-a-puntos.icon-opacity"]).toBe(0);
    relevo.atenuar(1, 0);
    expect(puestas["avisos-b-grupos.text-opacity"]).toBe(1);
  });
});
