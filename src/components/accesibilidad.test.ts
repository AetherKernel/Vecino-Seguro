import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Regresiones de la auditoria de accesibilidad (Lighthouse y axe, movil a 360 px).
 * Se leen las fuentes como texto: montar las pantallas pide todos los proveedores.
 */
function fuentes(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const ruta = join(dir, n);
    if (statSync(ruta).isDirectory()) return fuentes(ruta);
    return ruta.endsWith(".tsx") ? [ruta] : [];
  });
}
const leer = (ruta: string) => readFileSync(join(process.cwd(), ruta), "utf8");

describe("accesibilidad", () => {
  it("el texto blanco nunca va sobre el rojo claro (#ff5c5c da 3.02:1, menos de AA)", () => {
    const malas: string[] = [];
    for (const ruta of fuentes(join(process.cwd(), "src"))) {
      for (const [i, linea] of readFileSync(ruta, "utf8").split("\n").entries()) {
        if (/(?<![\w/:-])bg-alerta(?![\w/-])/.test(linea) && /text-white/.test(linea)) {
          malas.push(`${ruta}:${i + 1}`);
        }
      }
    }
    expect(malas).toEqual([]);
  });

  it("el rojo de emergencia con texto blanco llega a 4.5:1", () => {
    const css = leer("src/app/globals.css");
    const hex = /--color-emergencia:\s*#([0-9a-f]{6})/i.exec(css)?.[1];
    expect(hex).toBeDefined();
    const canal = (h: string) => {
      const v = parseInt(h, 16) / 255;
      return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    };
    const luz =
      0.2126 * canal(hex!.slice(0, 2)) + 0.7152 * canal(hex!.slice(2, 4)) + 0.0722 * canal(hex!.slice(4, 6));
    expect(1.05 / (luz + 0.05)).toBeGreaterThanOrEqual(4.5);
  });

  it("el nombre accesible de cada boton de llamada contiene su texto visible", () => {
    const f = leer("src/components/ui/BotonEmergencia.tsx");
    expect(f).toContain("aria-label={`${numero} ${nombre}: llamar`}");
    expect(f).toMatch(/\{numero\}<\/span>\{" "\}/);
  });

  it("los marcadores del mapa tienen nombre y un area de toque de al menos 24 px", () => {
    const f = leer("src/components/mapa/MapaLeaflet.tsx");
    expect(f).toMatch(/title=\{`\$\{obtenerCategoria\(reporte\.categoria\)\.nombre\} en/);
    const tam = /iconSize: \[(\d+), (\d+)\],\n\s+iconAnchor: \[\d+, \d+\],\n\s*\}\);\n\}\n\nconst ICONO_USUARIO/.exec(f);
    expect(Number(tam?.[1])).toBeGreaterThanOrEqual(24);
  });

  it.each([
    "src/components/navegacion/BarraPestanas.tsx",
    "src/app/layout.tsx",
    "src/app/error.tsx",
    "src/components/consentimiento/PuertaConsentimiento.tsx",
    "src/components/cuenta/PreferenciasAvisos.tsx",
    "src/components/arquitectura/PanelArquitectura.tsx",
  ])("%s usa 12 px como mínimo", (ruta) => {
    expect(leer(ruta)).not.toMatch(/text-\[(\d|1[01])px\]/);
  });
});
