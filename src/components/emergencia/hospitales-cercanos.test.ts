import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { HOSPITALES, hospitalesCercanos } from "@/lib/hospitales";
import { ListaCercanos } from "./HospitalesCercanos";

const html = renderToStaticMarkup(
  createElement(ListaCercanos, {
    cercanos: hospitalesCercanos({ lat: -12.0464, lng: -77.0428 }, undefined, 5),
  }),
);

describe("ListaCercanos", () => {
  it("muestra cinco establecimientos con distancia, horario y como llegar", () => {
    expect(html.match(/<li /g)).toHaveLength(5);
    expect(html).toMatch(/\d+ m|\d\.\d km/);
    expect(html).toMatch(/según el registro|llama antes/i);
    expect(html.match(/Cómo llegar/g)!.length).toBeGreaterThanOrEqual(5);
  });

  it("los enlaces externos se abren sin pasar el origen y los de llamada usan tel:", () => {
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).toContain("https://www.google.com/maps/dir/?api=1&amp;destination=");
    expect(html).toMatch(/href="tel:\+51\d+"/);
  });

  it("con anexo, llama al numero y dice el anexo tambien en la etiqueta del boton", () => {
    const conAnexo = HOSPITALES.establecimientos.find((h) => /anexo 5503/i.test(h.telefono ?? ""))!;
    const ficha = renderToStaticMarkup(
      createElement(ListaCercanos, { cercanos: [{ establecimiento: conAnexo, distanciaM: 100 }] }),
    );
    expect(ficha).toContain('href="tel:+5115374552"');
    expect(ficha).toContain("anexo 5503.</p>");
    expect(ficha).toContain(`aria-label="Llamar a ${conAnexo.nombre}, anexo 5503"`);
  });
});
