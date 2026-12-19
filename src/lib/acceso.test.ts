import { describe, expect, it } from "vitest";
import { rutaExigeConsentimiento, rutaRequiereSesion } from "./acceso";

describe("rutaRequiereSesion (ADR-043 + ADR-044)", () => {
  it("la vitrina publica no exige sesion: inicio, mapa, landing y arquitectura", () => {
    expect(rutaRequiereSesion("/")).toBe(false);
    expect(rutaRequiereSesion("/mapa")).toBe(false);
    expect(rutaRequiereSesion("/landing")).toBe(false);
    // ADR-044: el escaparate tecnico se queda abierto aunque no haya sesion.
    expect(rutaRequiereSesion("/arquitectura")).toBe(false);
  });

  it("exige sesion para reportar", () => {
    expect(rutaRequiereSesion("/reportar")).toBe(true);
  });

  it("exige sesion para el circulo", () => {
    expect(rutaRequiereSesion("/circulo")).toBe(true);
  });

  it("exige sesion para la cuenta", () => {
    expect(rutaRequiereSesion("/cuenta")).toBe(true);
  });

  it("tambien protege subrutas", () => {
    expect(rutaRequiereSesion("/reportar/confirmar")).toBe(true);
    expect(rutaRequiereSesion("/circulo/contactos")).toBe(true);
  });

  it("no confunde una ruta que solo empieza igual", () => {
    expect(rutaRequiereSesion("/reportaralgomasqueno")).toBe(false);
  });
});

describe("rutas sin consentimiento (ADR-108)", () => {
  it("deja leer los documentos y borrar la cuenta sin haber aceptado", () => {
    expect(rutaExigeConsentimiento("/terminos")).toBe(false);
    expect(rutaExigeConsentimiento("/privacidad")).toBe(false);
    expect(rutaExigeConsentimiento("/borrar-cuenta")).toBe(false);
  });

  it("el resto de la app pide aceptar", () => {
    expect(rutaExigeConsentimiento("/")).toBe(true);
    expect(rutaExigeConsentimiento("/reportar")).toBe(true);
    expect(rutaExigeConsentimiento("/terminos-falsos")).toBe(true);
  });
});
