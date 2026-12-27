import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ESTILOS_INCLUIDOS } from "@/lib/estilos/catalogo";
import { razonContraste } from "@/lib/estilos/contraste";
import { RADIOS_GRUPO } from "./marcas";
import { paletaMapa } from "./paleta";
import { LADO_ANILLO, RADIO_ANILLO, svgDeUbicacion } from "./ubicacion";

const leer = (ruta: string) => readFileSync(join(process.cwd(), ruta), "utf8");

describe("«Tu ubicación» en el mapa (VS-26)", () => {
  it("rodea al grupo más grande sin tocar su disco, y es un anillo hueco", () => {
    // El halo mide 6 px de ancho: su borde de dentro queda fuera del disco.
    expect(RADIO_ANILLO - 3).toBeGreaterThanOrEqual(RADIOS_GRUPO[2]);
    expect(LADO_ANILLO).toBeGreaterThan(2 * RADIO_ANILLO);
    expect(svgDeUbicacion()).toMatch(/^<svg [^>]*fill="none"[^>]*aria-hidden="true">/);
  });

  it("su color contrasta 3:1 o más con el mapa en los cinco estilos", () => {
    for (const e of ESTILOS_INCLUIDOS) {
      const p = paletaMapa(e);
      for (const suelo of [p.fondo, p.agua, p.parque])
        expect(razonContraste(e.colores.info, suelo), `${e.id} ${suelo}`).toBeGreaterThanOrEqual(3);
    }
  });

  it("los dos mapas dibujan el mismo anillo, con nombre para lector de pantalla y sin recibir el toque", () => {
    for (const f of ["MapaMapLibre", "MapaLeaflet"]) {
      const s = leer(`src/components/mapa/${f}.tsx`);
      expect(s, f).toContain("svgDeUbicacion()");
      expect(s, f).toContain("Tu ubicación");
    }
    expect(leer("src/app/globals.css")).toMatch(/\.anillo-yo \{[^}]*pointer-events: none;/);
  });
});
