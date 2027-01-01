import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { describe, expect, it, vi } from "vitest";
import { HOSPITALES, hospitalesCercanos } from "@/lib/hospitales";
import { HospitalesCercanos, ListaCercanos } from "./HospitalesCercanos";

const s = vi.hoisted(() => ({
  coordenada: null as { lat: number; lng: number } | null,
  precisionM: 20,
  sinUbicacion: "inactiva",
}));
vi.mock("@/components/proveedores/UbicacionProvider", () => ({
  useUbicacion: () => ({ ...s, sinLecturaDesde: null, estado: s.coordenada ? "lista" : s.sinUbicacion, solicitar: () => {} }),
}));
vi.mock("@/components/ubicacion/usePasosDeUbicacion", () => ({ usePasosDeUbicacion: () => "" }));

const html = renderToStaticMarkup(
  createElement(ListaCercanos, {
    cercanos: hospitalesCercanos({ lat: -12.0464, lng: -77.0428 }, undefined, 5),
  }),
);

const enTexto = (marcado: string) => marcado.replace(/<[^>]+>/g, "");

it("sin poder usar la ubicación, la tarjeta recuerda el 106 una vez, también si está bloqueada", () => {
  for (const [estado, veces] of [["inactiva", 0], ["denegada", 1], ["error", 1], ["no_soportada", 1]] as const) {
    Object.assign(s, { coordenada: null, sinUbicacion: estado });
    const tarjeta = enTexto(renderToStaticMarkup(createElement(HospitalesCercanos)));
    expect(tarjeta.split("En una emergencia, llama al 106.").length - 1, estado).toBe(veces);
  }
  s.sinUbicacion = "inactiva";
});

describe("ListaCercanos", () => {
  it("muestra cinco establecimientos con distancia, horario y como llegar", () => {
    expect(html.match(/<li /g)).toHaveLength(5);
    expect(html).toMatch(/\d+ m|\d\.\d km/);
    expect(html).toMatch(/según el registro|llama antes|por confirmar/i);
    expect(html.match(/Cómo llegar/g)!.length).toBeGreaterThanOrEqual(5);
  });

  it("los enlaces externos se abren sin pasar el origen y los de llamada usan tel:", () => {
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).toContain("https://www.google.com/maps/dir/?api=1&amp;destination=");
    expect(html).toMatch(/href="tel:\+51\d+"/);
  });

  it("Ventanilla no tiene «Llamar» ni enseña «ACTUALIZAR» como teléfono", () => {
    const ventanilla = HOSPITALES.establecimientos.find((h) => h.id === "renipress-00007126")!;
    expect(ventanilla.telefono).toBeNull();
    const ficha = renderToStaticMarkup(
      createElement(ListaCercanos, { cercanos: [{ establecimiento: ventanilla, distanciaM: 100 }] }),
    );
    expect(ficha).toContain("Hospital de Ventanilla");
    expect(ficha).toContain("Cómo llegar");
    expect(ficha).not.toMatch(/tel:\+|Llamar/);
    expect(ficha).not.toMatch(/actualizar/i);
  });

  it("Almenara: hospital de EsSalud, horario por confirmar y sin pedir que llamen antes", () => {
    const almenara = HOSPITALES.establecimientos.find((h) => h.id === "renipress-00009251")!;
    const ficha = renderToStaticMarkup(
      createElement(ListaCercanos, { cercanos: [{ establecimiento: almenara, distanciaM: 100 }] }),
    );
    expect(ficha).toContain("Hospital de EsSalud · La Victoria");
    expect(enTexto(ficha)).toContain("Horario por confirmar. En una emergencia, llama al 106.");
    expect(ficha).not.toMatch(/llama antes|18[.:]00|24 horas/i);
  });

  it("sin teléfono ofrece el 106 una sola vez, tocable y con «Cómo llegar» aparte", () => {
    const de = (id: string) => HOSPITALES.establecimientos.find((h) => h.id === id)!;
    const pintar = (id: string) =>
      renderToStaticMarkup(
        createElement(ListaCercanos, { cercanos: [{ establecimiento: de(id), distanciaM: 100 }] }),
      );
    const dosDeMayo = pintar("renipress-00006206");
    expect(enTexto(dosDeMayo)).toContain("Atiende las 24 horas (según el registro)");
    expect(enTexto(dosDeMayo)).toContain("Teléfono por confirmar. En una emergencia, llama al 106.");
    // Le faltan las dos cosas: un solo aviso.
    const naval = pintar("renipress-00008266");
    expect(enTexto(naval)).toContain(
      "Horario y teléfono por confirmar. En una emergencia, llama al 106.",
    );
    for (const ficha of [dosDeMayo, naval]) {
      expect(ficha.match(/href="tel:106"/g)).toHaveLength(1);
      expect(ficha.match(/106<\/span>/g)).toHaveLength(1);
      expect(ficha).toMatch(/href="tel:106" class="toque /);
      expect(ficha).not.toMatch(/tel:\+51/);
      expect(ficha).toContain("Cómo llegar");
    }
  });

  it("con anexo, llama al numero y dice el anexo tambien en la etiqueta del boton", () => {
    const conAnexo = {
      ...HOSPITALES.establecimientos.find((h) => h.id === "renipress-00027565")!,
      telefono: "5374552 Anexo 5503",
    };
    const ficha = renderToStaticMarkup(
      createElement(ListaCercanos, { cercanos: [{ establecimiento: conAnexo, distanciaM: 100 }] }),
    );
    expect(ficha).toContain('href="tel:+5115374552"');
    expect(ficha).toContain("anexo 5503.</p>");
    expect(ficha).toContain(`aria-label="Llamar a ${conAnexo.nombre}, anexo 5503"`);
  });
});

describe("Fuentes de la lista de hospitales (ADR-169, ADR-179)", () => {
  const pintar = (coordenada: typeof s.coordenada, precisionM = 20) => {
    Object.assign(s, { coordenada, precisionM });
    return renderToStaticMarkup(createElement(HospitalesCercanos));
  };
  const [aLaVista = "", plegado = ""] = pintar({ lat: -12.121, lng: -77.03 }).split("<details");

  it("sin ningún hospital a la vista no salen: ni antes de pedirlos ni sin distrito con un punto impreciso", () => {
    for (const html of [pintar(null), pintar({ lat: -12.121, lng: -77.03 }, 50_000)]) {
      expect(html).not.toContain("Cómo llegar");
      expect(html).not.toMatch(/Datos de:|licencia|no garantiza/);
    }
    expect(pintar(null)).toContain("Mostrar los más cercanos");
  });

  it("el nombre de cada fuente y su licencia se ven sin desplegar nada", () => {
    for (const fuente of HOSPITALES.fuentes) expect(aLaVista).toContain(fuente.nombre);
    expect(aLaVista).toContain("licencia ODC-By");
    expect(aLaVista).toContain("licencia ODbL 1.0");
    expect(aLaVista).toContain(HOSPITALES.aviso);
  });

  it("las fechas y el texto de cada licencia quedan en el desplegable", () => {
    for (const fuente of HOSPITALES.fuentes) expect(plegado).toContain(fuente.fecha);
    expect(plegado).toContain("https://opendatacommons.org/licenses/by/1-0/");
    expect(plegado).toContain("https://opendatacommons.org/licenses/odbl/1-0/");
  });
});
