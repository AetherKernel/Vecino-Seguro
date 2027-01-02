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
      /const publicar = \(\) => \{[^}]*?else if \(yaPregunto \|\| descripcion\.trim\(\) !== ""\) void enviar\(\);\s*else setYaPregunto\(true\);/,
    );
    expect(flujo).toContain('"Publicar así"');
    // Solo un aviso nuevo, elegir categoría o volver al que se mandó vuelven a preguntar.
    expect(flujo.match(/setYaPregunto\(false\)/g)).toHaveLength(3);
    expect(flujo).toMatch(/const reiniciar = \(\) => \{[^}]*setYaPregunto\(false\)/);
  });

  it("al elegir categoría la pregunta empieza de nuevo: el primer toque en una opción solo la marca (V2-160)", () => {
    expect(flujo).toMatch(/textoAlElegirCategoria\(categoria[\s\S]{0,320}setYaPregunto\(false\);\s*setPaso\("detalle"\);/);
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
    expect(flujo).toContain("descripcion: leerBorrador(cuenta).descripcion,");
  });
});

describe("en qué paso se está", () => {
  it("se ve y lo dice el lector de pantalla, y ningún texto promete otra cantidad", () => {
    for (const paso of [1, 2]) {
      expect(flujo).toContain(`aria-label="Paso ${paso} de 2: `);
      expect(flujo).toContain(`<NumeroDePaso paso={${paso}} />`);
    }
    for (const ruta of ["src/app/reportar/page.tsx", "src/data/arquitectura.json"]) {
      expect(readFileSync(join(process.cwd(), ruta), "utf8"), ruta).not.toMatch(/(3|tres) pasos[.,]/i);
    }
  });
});

describe("con muy poca altura se puede llegar a las opciones (VS-69)", () => {
  it("un botón sube a la pregunta y pasa el foco a la primera opción, solo donde la pantalla no sube sola", () => {
    expect(flujo).toContain('pregunta.current?.scrollIntoView({ block: "start", behavior: "instant" });');
    expect(flujo).toContain('pregunta.current?.querySelector("button")?.focus({ preventScroll: true });');
    expect(flujo).toContain("[@media(min-height:25.5rem)]:hidden");
    expect(flujo).toContain("Subir a las opciones");
    expect(flujo).toContain('window.matchMedia("(min-height: 25.5rem)")');
  });
});
