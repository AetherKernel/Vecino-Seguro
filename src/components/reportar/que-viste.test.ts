import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const flujo = readFileSync(join(process.cwd(), "src/components/reportar/FlujoReporte.tsx"), "utf8").replace(/\r\n/g, "\n");

describe("que un aviso diga qué pasó (ADR-172)", () => {
  it("la opción rápida es la pregunta del paso, y escribir queda como alternativa", () => {
    expect(flujo).toContain('"¿Qué viste?"} Toca una');
    expect(flujo).toContain('etiqueta="O cuéntalo con tus palabras (opcional)"');
  });

  it("sin nada dicho se pregunta una sola vez; la segunda, sale", () => {
    expect(flujo).toMatch(
      /const publicar = \(\) => \{\s*if \(yaPregunto \|\| descripcion\.trim\(\) !== ""\) void enviar\(\);\s*else setYaPregunto\(true\);/,
    );
    expect(flujo).toContain('"Publicar así"');
    // Solo un aviso nuevo vuelve a preguntar.
    expect(flujo.match(/setYaPregunto\(false\)/g)).toHaveLength(1);
    expect(flujo).toMatch(/const reiniciar = \(\) => \{[^}]*setYaPregunto\(false\)/);
  });

  it("ninguna pantalla promete una cantidad de toques: cambia con la pregunta, la cuenta y los permisos", () => {
    for (const ruta of ["page.tsx", "layout.tsx", "landing/page.tsx", "opengraph-image.tsx"]) {
      const texto = readFileSync(join(process.cwd(), "src/app", ruta), "utf8");
      expect(texto, ruta).toContain("con unos toques");
      expect(texto, ruta).not.toMatch(/(\d|un|dos|tres|cuatro|cinco) toques?/i);
    }
  });

  it("«Reintentar» no vuelve a preguntar", () => {
    expect(flujo).toContain("if (esFalloTecnico) void enviar();");
  });

  it("un doble toque en «Publicar» no contesta la pregunta", () => {
    expect(flujo).toContain("useSinToqueRepetido(preguntando);");
  });

  it("tocar una opción publica solo mientras se pregunta, y la pantalla lo dice antes", () => {
    expect(flujo).toContain("const tocarPublica = preguntando && listoParaEnviar;");
    expect(flujo).toContain("if (tocarPublica) void enviar();");
    expect(flujo).toContain('tocarPublica ? " y se publica" : ""');
    expect(flujo).toContain("Toca una opción y se publica.");
    // Lo que se envía es el texto de ese momento, con la opción recién tocada.
    expect(flujo).toContain("descripcion: enviado.descripcion,");
  });
});
