import { describe, expect, it } from "vitest";
import type { RespuestaMisDatos } from "./api/contrato";
import { archivoDeMisDatos, avisosQueQuedaronAqui, CIRCULO_EN_MIS_DATOS } from "./mis-datos";
import { soloLoPropio, type EstadoLocal, type ReporteLocal } from "./registro/local";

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

  it.each([
    ["sin leer la lista", undefined],
    ["con la lista vacía", []],
  ])("%s no afirma que nunca compartió, y dice que las fechas son las de ese teléfono", (_caso, lista) => {
    const { circulo } = JSON.parse(archivoDeMisDatos(datos, AHORA, lista).contenido) as {
      circulo: Record<string, unknown>;
    };
    expect("ubicacionCompartida" in circulo).toBe(false);
    expect(circulo.noIncluido).toMatch(/otras personas/);
    expect(circulo.noIncluido).toMatch(/teléfono de esta descarga: si se compartió desde otro, no aparecen/);
    expect(CIRCULO_EN_MIS_DATOS).toContain("desde este teléfono, si las hay");
  });

  it("los avisos que quedaron en el teléfono van aparte, con su foto y sin direcciones de nadie", () => {
    const local = (id: string, autorDireccion: string, esSemilla = false) =>
      ({
        id,
        autorDireccion,
        esSemilla,
        categoria: "infraestructura",
        descripcion: "Poste caído",
        coordenada: { lat: -12.04, lng: -77.04 },
        zonaNombre: "Cercado de Lima",
        creadoEn: AHORA,
        contentHash: "0x1",
        evidencia: { miniatura: "data:image/jpeg;base64,AAAA" },
        corroboradores: ["0xvecina"],
      }) as unknown as ReporteLocal;
    const estado = {
      reportes: [local("mio", "0xAAA"), local("alias", "0xccc"), local("madre", "0xbbb"), local("demo", "0xaaa", true)],
    } as unknown as EstadoLocal;
    // En un teléfono compartido, lo de la otra cuenta ni se cuenta ni se descarga.
    const mios = soloLoPropio(estado, ["0xaaa", "0xCCC", undefined]);
    expect(mios.map((r) => r.id)).toEqual(["mio", "alias"]);
    expect(soloLoPropio(null, ["0xaaa"])).toEqual([]);

    const { contenido } = archivoDeMisDatos(datos, AHORA, undefined, mios);
    const { avisosSoloEnEsteTelefono: van } = JSON.parse(contenido) as {
      avisosSoloEnEsteTelefono: Array<Record<string, unknown>>;
    };
    expect(van).toHaveLength(2);
    expect(van[0]).toMatchObject({ id: "mio", descripcion: "Poste caído", foto: "data:image/jpeg;base64,AAAA" });
    expect(contenido).not.toMatch(/0xaaa|0xccc|0xvecina/i);
    expect(archivoDeMisDatos(datos, AHORA).contenido).not.toContain("avisosSoloEnEsteTelefono");
  });

  it("no promete que nadie los ve ni dice que son de quien entró", () => {
    expect(avisosQueQuedaronAqui(1)).toBe(
      "En este teléfono hay 1 aviso de antes, hecho con tu cuenta o sin entrar con Google, que no pasó a la red de vecinos.",
    );
    expect(avisosQueQuedaronAqui(3)).toBe(
      "En este teléfono hay 3 avisos de antes, hechos con tu cuenta o sin entrar con Google, que no pasaron a la red de vecinos.",
    );
    expect(avisosQueQuedaronAqui(3)).not.toMatch(/no los ven|nadie|solo en|tienes|tus avisos/i);
  });

  it("no incluye el indicador ok de la respuesta HTTP", () => {
    const parseado = JSON.parse(archivoDeMisDatos(datos, AHORA).contenido) as Record<string, unknown>;
    expect("ok" in parseado).toBe(false);
  });
});
