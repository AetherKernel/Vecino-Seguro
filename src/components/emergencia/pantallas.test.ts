import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * Las pantallas que muestran el resultado de un aviso a la autoridad no pueden volver a
 * decir "escalado" por su cuenta ni a ofrecer solo los botones del backend (ADR-111).
 * Se leen como texto porque montarlas pide todo el AppProvider.
 */
const leer = (ruta: string) => readFileSync(new URL(ruta, import.meta.url), "utf8");

const PANTALLAS = {
  "resultado del reporte": "../reportar/FlujoReporte.tsx",
  "detalle del reporte": "../reportes/HojaDetalle.tsx",
};

describe("pantallas del aviso a la autoridad", () => {
  for (const [nombre, ruta] of Object.entries(PANTALLAS)) {
    describe(nombre, () => {
      const fuente = leer(ruta);

      it("no dice «escalado» por su cuenta ni ofrece enviar el aviso (ADR-116)", () => {
        expect(fuente).not.toContain("Aviso escalado con folio");
        expect(fuente).not.toMatch(
          /Serenazgo, Policía|serenazgo", "policia|<button[^>]*serenazgo/i,
        );
        // Solo el detalle muestra lo ya enviado antes de ADR-116, y lo hace con EstadoDelAviso.
        if (nombre === "detalle del reporte") expect(fuente).toContain("<EstadoDelAviso");
      });

      it("ofrece llamar al 105, 116 y 106", () => {
        expect(fuente).toContain("<LlamarEmergencia");
      });

      it("no promete que la red vecinal ya fue avisada", () => {
        expect(fuente).not.toContain("La red vecinal ya fue avisada");
      });
    });
  }

  it("la tarjeta no dice «En cadena» de un comprobante simulado", () => {
    const tarjeta = leer("../reportes/TarjetaReporte.tsx");
    expect(tarjeta).toMatch(
      /estadoAnclaje === "anclado" && reporte\.cadena && !reporte\.cadena\.simulado/,
    );
  });

  it("la tarjeta del reporte no marca como escalado un aviso que no llego", () => {
    const tarjeta = leer("../reportes/TarjetaReporte.tsx");
    expect(tarjeta).toContain("autoridadAvisada(reporte.escalamiento)");
    expect(tarjeta).toContain("Autoridad no avisada");
  });
});
