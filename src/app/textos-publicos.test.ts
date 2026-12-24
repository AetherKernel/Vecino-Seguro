import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * R-17 / ADR-111: ninguna autoridad recibe avisos, asi que la portada, la landing, los
 * metadatos y la tarjeta OG no pueden prometerlos. Se leen como texto porque montarlas
 * pide todo el proveedor de la app.
 */
const PANTALLAS = [
  "src/app/page.tsx",
  "src/app/landing/page.tsx",
  "src/app/layout.tsx",
  "src/app/opengraph-image.tsx",
  "src/components/landing/VistaEventosPublica.tsx",
  "README.md",
];

const PROHIBIDO =
  /escalas a serenazgo|escalamiento directo|Escalamiento a la autoridad|avisa a serenazgo|Hackathon Ethereum|Sin registro|sin registro|Sin formularios, sin|anclado con fecha cierta/;

describe("textos publicos", () => {
  for (const ruta of PANTALLAS) {
    it(`${ruta} no promete el aviso a la autoridad ni el hackathon`, () => {
      const fuente = readFileSync(join(process.cwd(), ruta), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
      expect(fuente).not.toMatch(PROHIBIDO);
    });
  }

  it("la portada manda a llamar y dice que la app todavía no avisa a la policía", () => {
    const fuente = readFileSync(join(process.cwd(), "src/app/page.tsx"), "utf8");
    expect(fuente).toContain("105, 116 o 106");
    expect(fuente).toContain("todavía no avisa a la policía ni al serenazgo");
  });

  /**
   * Lo que el vecino lee no habla de cadena ni de la red de pruebas, no muestra la insignia
   * de red ni la pestaña de arquitectura, y no vuelve a cifras sin fuente ni a contadores en
   * cero.
   */
  const PANTALLAS_DEL_VECINO = [
    "src/app/page.tsx",
    "src/app/mapa/page.tsx",
    "src/app/cuenta/page.tsx",
    "src/app/landing/page.tsx",
    "src/app/acerca/page.tsx",
    "src/app/layout.tsx",
    "src/app/manifest.ts",
    "src/components/navegacion/BarraPestanas.tsx",
    "src/components/inicio/MiZona.tsx",
  ];
  const NO_DEBE_VOLVER =
    /prueba en cadena|Arbitrum|Sepolia|Anclando de verdad|Arb Sepolia|evidencia inmutable|Arquit\.|reportes hoy|zonas activas|Por qu[eé] existe|5,600 habitantes|57 ?%|<IndicadorRed|0\.1\.0-beta/;

  for (const ruta of PANTALLAS_DEL_VECINO) {
    it(`${ruta} no habla de cadena ni muestra cifras sin fuente`, () => {
      const fuente = readFileSync(join(process.cwd(), ruta), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
      expect(fuente).not.toMatch(NO_DEBE_VOLVER);
    });
  }

  it("la barra no lleva la pestaña de arquitectura", () => {
    const barra = readFileSync(join(process.cwd(), "src/components/navegacion/BarraPestanas.tsx"), "utf8");
    expect(barra).not.toContain('href: "/arquitectura"');
  });
});
