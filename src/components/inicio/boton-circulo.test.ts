import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { BotonCirculo } from "./BotonCirculo";

const estado = vi.hoisted(() => ({
  contactos: [] as unknown[],
  listo: true,
  sesion: "authenticated",
  google: true,
}));

vi.mock("@/components/proveedores/CirculoProvider", () => ({
  useCirculo: () => ({ contactos: estado.contactos, listo: estado.listo }),
}));
vi.mock("@/components/proveedores/SesionProvider", () => ({ useGoogleDisponible: () => estado.google }));
vi.mock("next-auth/react", () => ({ useSession: () => ({ status: estado.sesion }) }));

/** Lo que se lee en el botón: los textos que no están ocultos. */
function visible(): string[] {
  const marcado = renderToStaticMarkup(createElement(BotonCirculo));
  return [...marcado.matchAll(/<span>([^<]+)<\/span>/g)].map((m) => m[1] ?? "");
}

describe("el botón del Círculo en Inicio (V2-135)", () => {
  beforeEach(() => {
    Object.assign(estado, { contactos: [], listo: true, sesion: "authenticated", google: true });
  });

  it("invita a crearlo sin contactos y a verlo con al menos uno", () => {
    expect(visible()).toEqual(["Crear mi Círculo"]);
    estado.contactos = [{ id: "c1" }];
    expect(visible()).toEqual(["Ver mi Círculo"]);
  });

  it("sin sesión invita a crearlo: no hay lista de nadie que leer", () => {
    Object.assign(estado, { listo: false, sesion: "unauthenticated" });
    expect(visible()).toEqual(["Crear mi Círculo"]);
  });

  it.each([
    ["se consulta la sesión", { sesion: "loading" }],
    ["hay sesión y falta leer su lista", { sesion: "authenticated" }],
    ["no hay login y falta leer la lista", { sesion: "unauthenticated", google: false }],
  ])("mientras %s no afirma ninguno, pero guarda el sitio de los dos", (_caso, cambio) => {
    Object.assign(estado, { listo: false }, cambio);
    expect(visible()).toEqual([]);
    const marcado = renderToStaticMarkup(createElement(BotonCirculo));
    expect(marcado).toContain('aria-label="Mi Círculo"');
    expect(marcado).toContain("Crear mi Círculo");
    expect(marcado).toContain("Ver mi Círculo");
  });
});
