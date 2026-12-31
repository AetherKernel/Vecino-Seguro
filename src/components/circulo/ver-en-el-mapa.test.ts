import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { familiarPedido, olvidarFamiliar, pedirFamiliar } from "@/lib/mapa/familiar";

const leer = (ruta: string) => readFileSync(join(process.cwd(), ruta), "utf8").replace(/\r\n/g, "\n");
const panel = leer("src/components/circulo/PanelCirculo.tsx");
const mapa = leer("src/components/mapa/MapaReportes.tsx");

describe("«Ver en el mapa» en la ficha de un familiar (VS-58)", () => {
  it("el pedido sirve una vez", () => {
    expect(familiarPedido()).toBeNull();
    pedirFamiliar("c1");
    expect(familiarPedido()).toBe("c1");
    olvidarFamiliar();
    expect(familiarPedido()).toBeNull();
  });

  it("solo sale con una ubicación vigente, y se va cuando vence", () => {
    expect(panel).toMatch(/\{enElMapa \? \(\s*<BotonEnlace\s+href="\/mapa"/);
    expect(panel).toContain("useRedibujarA(enElMapa ? ubicacionValeHasta(contacto) : null);");
  });

  it("la dirección es «/mapa» a secas y al Mapa solo pasa el id del contacto, en memoria", () => {
    expect(panel).toContain("onNavigate={() => pedirFamiliar(contacto.id)}");
    expect(leer("src/lib/mapa/familiar.ts").replace(/\/\*[\s\S]*?\*\//g, "")).not.toMatch(
      /Storage|history|location|coordenada|lat|lng/,
    );
  });

  it("nada flota encima de su punto hasta que la persona mueva el mapa, y el mapa queda a la vista", () => {
    expect(mapa).toContain("const mirandoFamiliar = vista !== null && vista === vistaDeFamiliar.current;");
    expect(mapa).toContain("nadaAqui && !mirandoFamiliar &&");
    expect(mapa).toContain("!(aMedias && detalle) && !mirandoFamiliar;");
    expect(mapa).toContain('if (quien) recuadro.current?.scrollIntoView({ block: "nearest", behavior: "instant" });');
  });

  it("el Mapa vuelve a mirar si la ubicación vale y olvida el pedido", () => {
    expect(mapa).toContain("c.id === pedidoAlEntrar && conUbicacionVigente(c, Date.now())");
    expect(mapa).toMatch(/useEffect\(\(\) => \{\s*olvidarFamiliar\(\);/);
  });
});
