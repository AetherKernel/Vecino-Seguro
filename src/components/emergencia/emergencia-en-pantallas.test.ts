import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import ErrorApp from "@/app/error";
import ErrorGlobal from "@/app/global-error";
import NoEncontrado from "@/app/not-found";
import { TELEFONOS_EMERGENCIA } from "@/lib/emergencias";
import { LlamadaUrgente } from "./LlamadaUrgente";

/**
 * Quien tiene una emergencia no puede quedarse sin salida: los tres numeros estan al abrir
 * Reportar (con y sin sesion) y en las tres pantallas de error. Salen de
 * TELEFONOS_EMERGENCIA, no se escriben a mano, y aparecen una sola vez por pantalla.
 */
const enlacesTel = (html: string) => [...html.matchAll(/href="tel:(\d+)"/g)].map((m) => m[1]);
const ESPERADOS = TELEFONOS_EMERGENCIA.map((t) => t.numero);
const leer = (ruta: string) => readFileSync(new URL(ruta, import.meta.url), "utf8");

describe("105, 116 y 106 donde alguien en peligro puede quedarse sin salida", () => {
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
      expect(etiqueta).toContain("background:#d63636");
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
  });
});
