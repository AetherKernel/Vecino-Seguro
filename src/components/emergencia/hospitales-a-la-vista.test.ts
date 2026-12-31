import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { HospitalesCercanos } from "./HospitalesCercanos";

vi.mock("@/components/proveedores/UbicacionProvider", () => ({
  useUbicacion: () => ({
    coordenada: { lat: -12.121, lng: -77.03 },
    precisionM: 20,
    sinLecturaDesde: null,
    estado: "lista",
    solicitar: () => {},
  }),
}));

describe("Hospitales: tres a la vista (V2-157, ADR-169)", () => {
  const tarjeta = renderToStaticMarkup(createElement(HospitalesCercanos));

  it("salen tres y el resto se pide con un botón que dice cuántos son", () => {
    expect(tarjeta.match(/<li [^>]*space-y-1\.5/g)).toHaveLength(3);
    expect(tarjeta).toMatch(/aria-expanded="false"[^>]*>Ver 2 más</);
  });

  it("en columnas, los botones de cada fila quedan a la misma altura aunque un texto ocupe más renglones", () => {
    expect(tarjeta.match(/<li [^>]*@2xl:flex @2xl:flex-col/g)).toHaveLength(3);
    expect(tarjeta.match(/<div class="[^"]*flex-wrap[^"]*@2xl:mt-auto"/g)).toHaveLength(3);
  });
});
