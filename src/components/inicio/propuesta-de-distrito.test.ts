import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { distritoPropuesto } from "@/lib/pedido-de-zona";
import { PropuestaDeDistrito } from "./PropuestaDeDistrito";

describe("el distrito se propone, no se impone (ADR-169)", () => {
  it("solo con una lectura de ahora y dentro de la cobertura", () => {
    expect(distritoPropuesto({ distrito: "Miraflores" }, null)).toBe("Miraflores");
    expect(distritoPropuesto({ distrito: "Miraflores" }, 1_000)).toBeNull();
    expect(distritoPropuesto({ distrito: null }, null)).toBeNull();
    expect(distritoPropuesto(null, null)).toBeNull();
  });

  it("pregunta, deja elegir otro y dice el margen si la ubicación es imprecisa", () => {
    const pinta = (margen: string | null) =>
      renderToStaticMarkup(
        createElement(PropuestaDeDistrito, {
          distrito: "Miraflores",
          margen,
          onConfirmar: () => {},
          onElegirOtro: () => {},
        }),
      );
    expect(pinta(null)).toContain("¿Vives en Miraflores?");
    expect(pinta(null)).toContain("Elegir otro distrito");
    expect(pinta(null)).not.toContain("fallar");
    expect(pinta("puede fallar por unos 3 km")).toContain("puede fallar por unos 3 km");
  });

  it("el margen va dentro de la frase y no la alarga: la pregunta mide lo mismo con ubicación aproximada (VS-103)", () => {
    const parrafo = (margen: string | null) => {
      const html = renderToStaticMarkup(
        createElement(PropuestaDeDistrito, { distrito: "Comas", margen, onConfirmar: () => {}, onElegirOtro: () => {} }),
      );
      expect(html.match(/<p /g)).toHaveLength(1);
      return /<p [^>]*>(.*?)<\/p>/.exec(html)![1]!.replace(/<[^>]+>/g, "");
    };
    expect(parrafo("puede fallar por unos 4,9 km").length).toBeLessThanOrEqual(parrafo(null).length + 2);
  });

  it("la tarjeta no pide el permiso por su cuenta", () => {
    const fuente = readFileSync(new URL("./MiZona.tsx", import.meta.url), "utf8");
    expect(fuente.match(/solicitar\(\)/g)).toHaveLength(1);
  });
});

describe("al cambiar la tarjeta el foco no se pierde (V2-164)", () => {
  const zona = readFileSync("src/components/inicio/MiZona.tsx", "utf8").replace(/\r\n/g, "\n");

  it("confirmar, pedir otro distrito, «Cambiar zona» y elegir de la lista lo llevan al título", () => {
    expect(zona).toMatch(/onConfirmar=\{\(\) => \{\s*focoPendiente\.current = "titulo";/);
    expect(zona).toMatch(/onElegirOtro=\{\(\) => \{\s*focoPendiente\.current = "titulo";\s*setCambiando\(true\);/);
    expect(zona).toMatch(/focoPendiente\.current = "titulo";\s*setGuardadoConTeclado\(false\);\s*setAnterior\([^)]*\);\s*setCambiando\(true\);\s*\}\}\s*className="toque shrink-0/);
    expect(zona).toContain('if (!conTeclado.current) focoPendiente.current = "titulo";');
    expect(zona).toMatch(/<h3 ref=\{titulo\} tabIndex=\{-1\}[^>]*>\s*¿En qué distrito vives\?/);
    expect(zona).toMatch(/<h3 ref=\{titulo\} tabIndex=\{-1\}[^>]*>\s*Tu zona:/);
  });

  it("«Volver a…» lo devuelve a «Cambiar zona»", () => {
    expect(zona).toMatch(/focoPendiente\.current = guardadoConTeclado \? "titulo" : "cambiar";\s*dejarElGps\(\);[\s\S]{0,400}?setCambiando\(false\);/);
    expect(zona).toContain("ref={botonCambiar}");
  });

  it("cuando responde el GPS lo recoge solo si la persona no lo puso en otra parte", () => {
    expect(zona).toContain("const libre = aLaVista && (activo === document.body || (tarjeta?.contains(activo) ?? false));");
    expect(zona).toContain("if (libre) titulo.current?.focus({ preventScroll: true });");
    expect(zona).toContain('if (libre) focoPendiente.current = "titulo_quieto";');
    expect(zona).toContain('if (destino !== "titulo_quieto") elemento?.scrollIntoView({ block: "nearest" });');
  });
});

describe("la lista de distritos se puede recorrer con el teclado (VS-70)", () => {
  const zona = readFileSync("src/components/inicio/MiZona.tsx", "utf8").replace(/\r\n/g, "\n");

  it("distingue la tecla del toque y del ratón", () => {
    expect(zona).toMatch(/onKeyDown=\{\(\) => \{\s*conTeclado\.current = true;/);
    expect(zona).toMatch(/onPointerDown=\{\(\) => \{\s*conTeclado\.current = false;/);
  });

  it("con teclado guarda y deja la lista abierta; con toque o ratón, cierra y va al título", () => {
    expect(zona).toMatch(/guardarAqui\(valor\);\s*setDistrito\(valor\);/);
    expect(zona).toContain("setCambiando(conTeclado.current);");
    expect(zona).toContain('if (!conTeclado.current) focoPendiente.current = "titulo";');
  });

  it("tras guardar con teclado, «Volver a…» pasa a «Listo»", () => {
    expect(zona).toContain('{guardadoConTeclado || anterior === null ? "Listo" : `Volver a ${anterior.distrito}`}');
    expect(zona).toMatch(/setGuardadoConTeclado\(false\);\s*setAnterior\([^)]*\);\s*setCambiando\(true\);/);
  });
});
