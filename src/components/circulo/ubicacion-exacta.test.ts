import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import arquitectura from "@/data/arquitectura.json";
import { TEXTO_UBICACION_EXACTA } from "@/lib/circulo-compartir";
import { hechosDePrivacidad } from "@/lib/privacidad-datos";
import { resumenDePrivacidad } from "@/lib/privacidad-resumen";

/** El Círculo envía la posición sin redondear: se dice antes de aceptar y ningún texto lo niega. */
describe("la ubicación del Círculo es exacta y se dice", () => {
  it("quien va a compartir lo lee antes de elegir el tiempo y del botón", () => {
    expect(TEXTO_UBICACION_EXACTA).toMatch(
      /^verá tu ubicación sin redondear, tan precisa como la dé tu teléfono, mientras tengas la app abierta\. Si cambias de app, puede seguir viéndose un rato; si la cierras o bloqueas el teléfono, tu último punto puede seguir viéndose unos 15 minutos más\. Cuando se acaba el tiempo que elijas, deja de verse\.$/,
    );

    const fuente = readFileSync(new URL("./VincularCirculo.tsx", import.meta.url), "utf8");
    const paso = fuente.slice(fuente.indexOf("function Consentimiento("));
    const texto = paso.indexOf("{invitacion.alias}</span> {TEXTO_UBICACION_EXACTA}");
    expect(texto).toBeGreaterThan(0);
    expect(texto).toBeLessThan(paso.indexOf("¿Por cuánto tiempo?"));
    expect(texto).toBeLessThan(paso.indexOf("aceptarInvitacion(invitacion, duracion)"));
  });

  it("la privacidad distingue los avisos (redondeados) del Círculo (exacta)", () => {
    for (const lista of [false, true].flatMap((modo) => [hechosDePrivacidad(modo), resumenDePrivacidad(modo)])) {
      const redondeo = lista.filter((l) => /redonde(a|ada) .*100 m|redondea la ubicación/.test(l));
      expect(redondeo.length).toBeGreaterThan(0);
      for (const linea of redondeo) expect(linea).toMatch(/aviso|Al reportar/);
      expect(lista.filter((l) => /Círculo/.test(l) && /exacta/.test(l))).toHaveLength(1);
    }
  });

  it("la arquitectura no dice que toda coordenada se redondea", () => {
    const textos = JSON.stringify(arquitectura);
    expect(textos).not.toMatch(/Las coordenadas se redondean/);
    expect(textos).toMatch(/Las coordenadas de un aviso se redondean a ~110 m/);
    expect(textos).toMatch(/con el Círculo se comparte la posición exacta, cifrada/);
  });
});
