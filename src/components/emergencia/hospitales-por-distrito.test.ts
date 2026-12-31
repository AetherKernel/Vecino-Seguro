import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { distanciaDesdeElCentro, hospitalesCercanos } from "@/lib/hospitales";
import { puntoDemasiadoImpreciso } from "@/lib/margen-ubicacion";
import { alCambiarZonaElegida, guardarZonaElegida } from "@/lib/zona-elegida";
import { coordenadaDeDistrito } from "@/lib/zonas";
import { HospitalesCercanos, ListaCercanos } from "./HospitalesCercanos";

const s = vi.hoisted(() => ({ precisionM: 20 }));
vi.mock("@/components/proveedores/UbicacionProvider", () => ({
  useUbicacion: () => ({
    coordenada: { lat: -12.121, lng: -77.03 },
    precisionM: s.precisionM,
    sinLecturaDesde: null,
    estado: "lista",
    solicitar: () => {},
  }),
}));
vi.mock("@/components/ubicacion/usePasosDeUbicacion", () => ({ usePasosDeUbicacion: () => "" }));

const tarjeta = (precisionM: number) => {
  s.precisionM = precisionM;
  return renderToStaticMarkup(createElement(HospitalesCercanos));
};
const enTexto = (marcado: string) => marcado.replace(/<!-- -->/g, "").replace(/<[^>]+>/g, "");

describe("con una ubicación muy imprecisa, hospitales por distrito (VS-77, ADR-175)", () => {
  it("más de 5 km es demasiado; 5 km todavía no", () => {
    expect([null, 20, 5_000].map(puntoDemasiadoImpreciso)).toEqual([false, false, false]);
    expect([5_001, 50_000].map(puntoDemasiadoImpreciso)).toEqual([true, true]);
  });

  it("sin distrito no muestra ninguna lista: lo pide, con el 106 a la vista", () => {
    const html = tarjeta(50_000);
    expect(enTexto(html)).toContain("Tu ubicación falla por unos 50 km.");
    expect(enTexto(html)).toContain("Elige tu distrito para ver los más cercanos a su centro.");
    expect(html).not.toContain("<li ");
    expect(html).not.toContain("Cómo llegar");
    expect(html).toContain("<select");
    expect(html).toContain('href="tel:106"');
    expect(enTexto(html)).toContain("Calculado en tu teléfono: tu ubicación no se envía a nadie.");
  });

  it("con 5 km sigue como siempre", () => {
    const html = tarjeta(5_000);
    expect(enTexto(html)).toContain("puede fallar por unos 5 km");
    expect(html).toContain("<li ");
    expect(html).not.toContain("<select");
    expect(html).not.toContain("centro del distrito");
  });

  it("desde el centro, las distancias son redondeadas y dicen desde dónde", () => {
    expect([410, 999, 1_400, 2_600].map(distanciaDesdeElCentro)).toEqual([
      "A menos de 1 km del centro del distrito",
      "A menos de 1 km del centro del distrito",
      "A cerca de 1 km del centro del distrito",
      "A cerca de 3 km del centro del distrito",
    ]);
    const centro = coordenadaDeDistrito("Villa El Salvador")!;
    const html = renderToStaticMarkup(
      createElement(ListaCercanos, { cercanos: hospitalesCercanos(centro, undefined, 5), desdeElCentro: true }),
    );
    expect(enTexto(html).match(/del centro del distrito/g)).toHaveLength(5);
    expect(html).not.toMatch(/\d+ m<|\d\.\d km/);
  });

  const fuente = readFileSync("src/components/emergencia/HospitalesCercanos.tsx", "utf8").replace(/\r\n/g, "\n");

  it("se ordena desde el centro del distrito elegido, y se puede cambiar ahí", () => {
    expect(fuente).toContain("const desde = porDistrito ? (distrito ? coordenadaDeDistrito(distrito) : null) : coordenada;");
    expect(fuente).toContain("guardarZonaElegida(lista.value);");
  });

  it("si lo enfocado desaparece, el foco queda en el título sin mover la pantalla", () => {
    expect(fuente).toContain("titulo.current?.focus({ preventScroll: true });");
  });
});

describe("el distrito elegido avisa a la otra tarjeta (ADR-175)", () => {
  afterEach(() => vi.unstubAllGlobals());
  const almacen = { getItem: () => null, setItem: () => {}, removeItem: () => {} };

  it("quien escucha recibe el distrito, aunque no se pueda guardar", () => {
    vi.stubGlobal("window", new EventTarget());
    const oidos: (string | null)[] = [];
    const dejar = alCambiarZonaElegida((d) => oidos.push(d));
    guardarZonaElegida("Comas", almacen);
    guardarZonaElegida("Narnia", almacen);
    guardarZonaElegida("Lince", null);
    dejar();
    guardarZonaElegida("Ate", almacen);
    expect(oidos).toEqual(["Comas", null, "Lince"]);
  });
});
