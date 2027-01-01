import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import ErrorApp from "@/app/error";
import ErrorGlobal from "@/app/global-error";
import NoEncontrado from "@/app/not-found";
import { AVISO_COMPLEMENTA, TELEFONOS_EMERGENCIA } from "@/lib/emergencias";
import { LlamadaUrgente } from "./LlamadaUrgente";

/**
 * Quien tiene una emergencia no puede quedarse sin salida: los tres numeros estan al abrir
 * Reportar (con y sin sesion), en la puerta de Terminos y en las tres pantallas de error. Salen de
 * TELEFONOS_EMERGENCIA, no se escriben a mano, y aparecen una sola vez por pantalla.
 */
const enlacesTel = (html: string) => [...html.matchAll(/href="tel:(\d+)"/g)].map((m) => m[1]);
const ESPERADOS = TELEFONOS_EMERGENCIA.map((t) => t.numero);
const leer = (ruta: string) => readFileSync(new URL(ruta, import.meta.url), "utf8");

describe("105, 116 y 106 donde alguien en peligro puede quedarse sin salida", () => {
  it("si el aviso no se envió, con letra grande van antes del mensaje y una sola vez a la vista", () => {
    const flujo = leer("../reportar/FlujoReporte.tsx");
    const fallo = flujo.slice(flujo.indexOf("if (!resultado.ok)"), flujo.indexOf("const { reporte } = resultado;"));
    const primero = fallo.indexOf('className="hidden ficha-entera:block apretado:block');
    expect(primero).toBeGreaterThan(-1);
    expect(primero).toBeLessThan(fallo.indexOf('role="alert"'));
    expect(fallo).toContain("space-y-2 ficha-entera:hidden apretado:hidden");
    expect(fallo.match(/<LlamarEmergencia \/>/g)).toHaveLength(2);
  });

  it("tras publicar, «Ver en el mapa» va justo después de los números y los hospitales se abren al tocar", () => {
    const flujo = leer("../reportar/FlujoReporte.tsx").replaceAll("\r\n", "\n");
    const publicado = flujo.slice(flujo.indexOf("const { reporte } = resultado;"));
    const orden = ["<LlamarEmergencia />", "Ver en el mapa", "¿Alguien herido? Hospitales cerca", "<HospitalesCercanos />", "La app todavía no avisa", "Datos del registro"];
    const donde = orden.map((t) => publicado.indexOf(t));
    expect(donde).not.toContain(-1);
    expect(donde).toEqual([...donde].sort((a, b) => a - b));
    // Dentro va la tarjeta entera: la advertencia, las fuentes y las licencias no se pliegan aparte (ADR-179).
    expect(publicado).toMatch(/<\/summary>\s*<div className="desplegado mt-2">\s*<HospitalesCercanos \/>\s*<\/div>\s*<\/details>/);
  });

  it("cada caso de una variante repite `@media`: sin él, Tailwind lo descarta", () => {
    const variantes = leer("../../app/globals.css").match(/^@custom-variant .*\(@media .*$/gm) ?? [];
    expect(variantes.length).toBeGreaterThanOrEqual(4);
    for (const v of variantes) expect(v).not.toMatch(/, (?!@media)/);
  });

  it("el bloque trae los tres enlaces tel: y no promete que la app avise a nadie", () => {
    const html = renderToStaticMarkup(createElement(LlamadaUrgente));
    expect(enlacesTel(html)).toEqual(ESPERADOS);
    expect(html).toContain("Si estás en peligro, llama ahora.");
    expect(html).not.toMatch(/avisamos|avisaremos|ya fue avisad/i);
  });

  it("error.tsx y not-found.tsx muestran los tres numeros una sola vez", () => {
    const error = renderToStaticMarkup(
      createElement(ErrorApp, { error: new Error("x"), reset: () => {} }),
    );
    const noEncontrado = renderToStaticMarkup(createElement(NoEncontrado));
    expect(enlacesTel(error)).toEqual(ESPERADOS);
    expect(enlacesTel(noEncontrado)).toEqual(ESPERADOS);
  });

  it("global-error.tsx usa enlaces tel: con estilos en linea de al menos 44 px", () => {
    const html = renderToStaticMarkup(
      createElement(ErrorGlobal, { error: new Error("x"), reset: () => {} }),
    );
    expect(enlacesTel(html)).toEqual(ESPERADOS);
    for (const etiqueta of html.match(/<a [^>]*href="tel:[^>]*>/g) ?? []) {
      expect(etiqueta).toMatch(/min-height:(\d+)px/);
      expect(Number(/min-height:(\d+)px/.exec(etiqueta)?.[1])).toBeGreaterThanOrEqual(44);
      expect(etiqueta).toContain("background:#b3261e");
      expect(etiqueta).toContain("color:#ffffff");
    }
    // Reemplaza <html>: no puede depender de las clases del tema ni de los componentes.
    expect(leer("../../app/global-error.tsx")).not.toContain("components/");
  });

  it("Reportar los muestra con sesion (paso de categoria) y sin sesion (puerta), una vez", () => {
    const flujo = leer("../reportar/FlujoReporte.tsx");
    const categoria = flujo.slice(flujo.indexOf('if (paso === "categoria")'));
    expect(categoria.slice(0, categoria.indexOf("// --- Paso 2"))).toContain("<LlamadaUrgente />");
    const puerta = leer("../acceso/PuertaAcceso.tsx");
    expect(puerta.match(/<LlamadaUrgente/g)).toHaveLength(1);
    // Va antes del boton de Google y solo en /reportar.
    expect(puerta).toMatch(/pathname === "\/reportar" \? <LlamadaUrgente/);
    expect(puerta.indexOf("<LlamadaUrgente")).toBeLessThan(puerta.indexOf("Continuar con Google"));
    // Justo tras el título y antes de la explicación, para verse antes con letra grande.
    expect(puerta).toMatch(/\{copy\.titulo\}<\/h1>\s*(?:\{\/\*[^*]*\*\/\}\s*)?\{pathname === "\/reportar" \? <LlamadaUrgente/);
    expect(puerta.indexOf("<LlamadaUrgente")).toBeLessThan(puerta.indexOf("{copy.bajada}"));
  });

  it("la puerta de Términos los muestra justo tras el título, sin depender de aceptar nada", () => {
    const f = leer("../consentimiento/PuertaConsentimiento.tsx");
    expect(f.match(/<LlamadaUrgente/g)).toHaveLength(1);
    // Suelto en el formulario: ni dentro de un condicional ni después de las casillas.
    expect(f).toMatch(/<\/h1>\s*\{\/\*[^*]*\*\/\}\s*<LlamadaUrgente className="mt-2" \/>/);
    // Nada por encima del título: con letra al 200 % empujaba el 106 fuera de la pantalla.
    expect(f).toMatch(/pt-4"\s*>\s*<h1 id="titulo-consentimiento"/);
    expect(f.indexOf("<LlamadaUrgente")).toBeLessThan(f.indexOf("<Casilla"));
    // Y abre arriba aunque ya se hubiera bajado en la app.
    expect(f).toMatch(/if \(oculto\) return;\s*const arriba = \(\) => window\.scrollTo\(\{ top: 0[^\n]*\s*arriba\(\);/);
  });
});

describe("105, 116 y 106 con letra grande y en un celular (V2-024, 025, 027)", () => {
  it("la rejilla pasa a menos columnas en vez de desbordar el nombre («Bomberos»)", () => {
    const html = renderToStaticMarkup(createElement(LlamadaUrgente));
    expect(html).toContain("auto-fit,minmax(min(100%,4.25rem),1fr)");
    expect(html).not.toContain("grid-cols-3");
    expect(html).toContain("min-w-0");
    expect(html).toContain("[overflow-wrap:anywhere]");
    // Y siguen siendo de 44 px como mínimo.
    expect(html).toContain("toque");
  });

  it("global-error usa la misma rejilla y trae viewport y título (si no, un celular lo muestra ancho)", () => {
    const html = renderToStaticMarkup(
      createElement(ErrorGlobal, { error: new Error("x"), reset: () => {} }),
    );
    expect(html).toContain("repeat(auto-fit, minmax(min(100%, 4.25rem), 1fr))");
    expect(html).toContain("min-width:0");
    expect(html).toContain('<meta name="viewport" content="width=device-width, initial-scale=1"/>');
    expect(html).toContain("<title>Vecino Seguro no pudo iniciar</title>");
    // Los números van antes del texto y del botón, para verse con letra grande.
    expect(html.indexOf('href="tel:105"')).toBeLessThan(html.indexOf("Recarga la página"));
    expect(html.indexOf('href="tel:105"')).toBeLessThan(html.indexOf("Reintentar"));
  });

  it("en el error y la 404 los números van antes de los botones, para verse con letra grande", () => {
    for (const ruta of ["../../app/error.tsx", "../../app/not-found.tsx"]) {
      const fuente = leer(ruta);
      expect(fuente.match(/<LlamadaUrgente/g)).toHaveLength(1);
      const numeros = fuente.indexOf("<LlamadaUrgente");
      // Justo después del título y antes del texto y de los botones.
      expect(numeros).toBeGreaterThan(fuente.indexOf("</h1>"));
      expect(numeros).toBeLessThan(fuente.indexOf("<p className"));
      expect(numeros).toBeLessThan(fuente.indexOf("Ir al inicio"));
    }
    expect(leer("../../app/error.tsx").indexOf("<LlamadaUrgente")).toBeLessThan(
      leer("../../app/error.tsx").indexOf("Reintentar"),
    );
  });

  it("la 404 lleva tildes", () => {
    const fuente = leer("../../app/not-found.tsx");
    expect(fuente).toContain("El enlace está roto o la pantalla se movió.");
    expect(fuente).not.toMatch(/esta roto|se movio/);
  });
});

describe("aviso obligatorio del núcleo de diseño", () => {
  it("dice lo mismo que docs/design-system/DESIGN.md, letra por letra", () => {
    expect(leer("../../../docs/design-system/DESIGN.md")).toContain(`"${AVISO_COMPLEMENTA}"`);
  });

  it("está en Inicio, al pie de todas las páginas, en las dos puertas y en las pantallas sin app", () => {
    for (const ruta of [
      "../../app/page.tsx",
      "../navegacion/PieLegal.tsx",
      "../acceso/PuertaAcceso.tsx",
      "../consentimiento/PuertaConsentimiento.tsx",
      "../../app/global-error.tsx",
    ])
      expect(leer(ruta), ruta).toContain("{AVISO_COMPLEMENTA}");
    expect(leer("../../../public/sin-conexion.html")).toContain(AVISO_COMPLEMENTA);
  });

  it("va después de los tres números y no los empuja", () => {
    for (const [ruta, numeros] of [
      ["../../app/page.tsx", "<LlamarEmergencia />"],
      ["../acceso/PuertaAcceso.tsx", "<LlamadaUrgente"],
      ["../consentimiento/PuertaConsentimiento.tsx", "<LlamadaUrgente"],
    ] as const) {
      const donde = leer(ruta).indexOf(numeros);
      // Sin los números, `indexOf` da -1 y también sería «antes».
      expect(donde, ruta).toBeGreaterThanOrEqual(0);
      expect(donde, ruta).toBeLessThan(leer(ruta).indexOf("{AVISO_COMPLEMENTA}"));
    }
  });
});

describe("Inicio en un celular bajo (V2-150)", () => {
  it("los tres números van justo tras «Reportar un aviso», antes de los accesos y de los textos", () => {
    const inicio = leer("../../app/page.tsx");
    const numeros = inicio.indexOf("<LlamarEmergencia />");
    expect(numeros).toBeGreaterThan(inicio.indexOf("Reportar un aviso"));
    for (const despues of ["<MiZona />", "Ver el mapa", "Mi familia", "{AVISO_COMPLEMENTA}", "<HospitalesCercanos />"])
      expect(numeros, despues).toBeLessThan(inicio.indexOf(despues));
  });

  it("«Hospitales cerca» va justo debajo de los tres números, sin empujarlos (ADR-179)", () => {
    expect(leer("../../app/page.tsx")).toMatch(/<LlamarEmergencia \/>\s*<AccesoHospitales \/>\s*<\/section>/);
  });

  it("«Tu zona» va antes que los accesos, los textos y los hospitales (ADR-169)", () => {
    const inicio = leer("../../app/page.tsx");
    const zona = inicio.indexOf("<MiZona />");
    for (const despues of ["Ver el mapa", "{AVISO_COMPLEMENTA}", "<HospitalesCercanos />", "<BotonCirculo />"]) {
      expect(inicio.indexOf(despues), despues).toBeGreaterThan(zona);
    }
    expect(zona).toBeGreaterThan(0);
  });

  it("la frase de arriba solo habla de avisar a los vecinos con la red activa (ADR-169)", () => {
    const inicio = leer("../../app/page.tsx");
    expect(inicio).toMatch(
      /CONFIG\.modoRegistro === "api"\s*\? "Mira qué pasó cerca de tu casa y avisa a tus vecinos\."\s*: "[^"]*solo en este teléfono\."/,
    );
  });
});
