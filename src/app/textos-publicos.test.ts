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
});
