import { describe, expect, it } from "vitest";
import type { RespuestaMisDatos } from "./api/contrato";
import { archivoDeMisDatos } from "./mis-datos";

const AHORA = Date.UTC(2026, 11, 16, 15, 30);

const datos: RespuestaMisDatos = {
  ok: true,
  autorSeudonimo: "vecino-0042",
  reportes: [],
  corroboraciones: [{ reporteId: "r1", creadoEn: AHORA - 1000 }],
  denuncias: [{ reporteId: "r2", motivo: "spam", detalle: "repetido", creadoEn: AHORA - 500 }],
  consentimiento: {
    versionTerminos: "borrador-v0.3",
    aceptadoEn: AHORA - 2000,
    notificaciones: false,
    correoNovedades: false,
  },
};

describe("archivo de mis datos", () => {
  it("el nombre lleva la fecha y la extension json", () => {
    expect(archivoDeMisDatos(datos, AHORA).nombre).toBe("mis-datos-vecino-seguro-2026-12-16.json");
  });

  it("el contenido es JSON valido con el alias, los reportes y las confirmaciones", () => {
    const { contenido } = archivoDeMisDatos(datos, AHORA);
    const parseado = JSON.parse(contenido) as Record<string, unknown>;
    expect(parseado.autorSeudonimo).toBe("vecino-0042");
    expect(parseado.reportes).toEqual([]);
    expect(parseado.corroboraciones).toEqual(datos.corroboraciones);
    expect(parseado.denuncias).toEqual(datos.denuncias);
    expect(parseado.consentimiento).toEqual(datos.consentimiento);
    expect(parseado.descargadoEn).toBe("2026-12-16T15:30:00.000Z");
  });

  it("del Círculo van tus fechas y ningún dato de la otra persona ni la clave", () => {
    const { contenido } = archivoDeMisDatos(datos, AHORA, [
      {
        vinculoId: "vinculo-secreto",
        clave: "clave-secreta",
        aliasObservador: "vecina-3311",
        otorgadoEn: AHORA - 5000,
        expiraEn: null,
        revocadoEn: AHORA - 100,
      },
    ]);
    const { circulo } = JSON.parse(contenido) as {
      circulo: { ubicacionCompartida: unknown[]; noIncluido: string };
    };
    expect(circulo.ubicacionCompartida).toEqual([
      { otorgadoEn: AHORA - 5000, expiraEn: null, revocadoEn: AHORA - 100 },
    ]);
    expect(circulo.noIncluido).toMatch(/no va aquí.*otras personas/);
    expect(contenido).not.toMatch(/vinculo-secreto|clave-secreta|vecina-3311/);
  });

  it("sin la lista del Círculo no afirma que nunca compartió, pero dice qué falta", () => {
    const { circulo } = JSON.parse(archivoDeMisDatos(datos, AHORA).contenido) as {
      circulo: Record<string, unknown>;
    };
    expect("ubicacionCompartida" in circulo).toBe(false);
    expect(circulo.noIncluido).toMatch(/otras personas/);
  });

  it("no incluye el indicador ok de la respuesta HTTP", () => {
    const parseado = JSON.parse(archivoDeMisDatos(datos, AHORA).contenido) as Record<string, unknown>;
    expect("ok" in parseado).toBe(false);
  });
});
