import { readFileSync, readdirSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";

/** La app no ofrece avisar a Serenazgo, Policía o Ambulancia y no llama a /api/escalamiento (ADR-116). */
describe("el aviso a la autoridad está apagado (ADR-116)", () => {
  it("ninguna pantalla ni proveedor llama a /api/escalamiento ni ofrece los botones", () => {
    const archivos: string[] = [];
    const recorrer = (dir: string) => {
      for (const nombre of readdirSync(dir)) {
        const ruta = `${dir}/${nombre}`;
        if (statSync(ruta).isDirectory()) recorrer(ruta);
        else if (/\.(ts|tsx)$/.test(nombre) && !/\.test\.tsx?$/.test(nombre)) archivos.push(ruta);
      }
    };
    recorrer("src/components");
    recorrer("src/lib");
    for (const ruta of archivos) {
      // El contrato describe la ruta del backend, que responde 410 con el interruptor apagado.
      if (ruta === "src/lib/api/contrato.ts") continue;
      const fuente = readFileSync(ruta, "utf8");
      expect(fuente, ruta).not.toContain("/api/escalamiento");
      expect(fuente, ruta).not.toMatch(
        /\bescalar\(|manejarEscalar|Aviso a la autoridad \(en prepar/,
      );
    }
  });

  it("la hoja de detalle y el resultado de un reporte solo ofrecen llamar", () => {
    for (const ruta of [
      "src/components/reportes/HojaDetalle.tsx",
      "src/components/reportar/FlujoReporte.tsx",
    ]) {
      const f = readFileSync(ruta, "utf8");
      expect(f, ruta).not.toMatch(/etiqueta: "(Serenazgo|Policía|Ambulancia)"/);
      expect(f, ruta).toContain("todavía no avisa a la policía ni al serenazgo");
    }
  });
});
