import { describe, expect, it } from "vitest";
import { LIMITES_ANTISYBIL } from "../../src/lib/antisybil";
import { MIRAFLORES, montar, pedir, reporteValido, T0, type Montaje } from "./pruebas/ayudas";

/**
 * Comportamiento del anti-Sybil visto desde la API (ADR-002, ADR-014, ADR-041): demuestra
 * que el servidor APLICA la regla de `src/lib/antisybil.ts` con su propio reloj. La regla
 * en si tiene sus tests junto a la funcion; aqui no se vuelve a especificar.
 */

const {
  ventanaMs,
  esperaMismaZonaMs,
  ventanaCorroboracionMs,
  maxReportesPorVentana,
} = LIMITES_ANTISYBIL;

/** Zonas distintas: ~1,1 km entre una y otra. */
const zona = (i: number) => ({ lat: MIRAFLORES.lat + i * 0.01, lng: MIRAFLORES.lng });
/** A ~289 m y ~311 m de MIRAFLORES: justo dentro y justo fuera del radio de 300 m. */
const DENTRO = { lat: -12.1245, lng: -77.0297 };
const FUERA = { lat: -12.1247, lng: -77.0297 };

const publicar = (m: Montaje, como: string, extra: Record<string, unknown> = {}) =>
  pedir(m, "POST", "/api/reportes", { como, cuerpo: reporteValido(extra) });

const idDe = (r: Awaited<ReturnType<typeof publicar>>) => (r.json.reporte as { id: string }).id;

const corroborar = (m: Montaje, id: string, como: string, ubicacion: unknown) =>
  pedir(m, "POST", `/api/reportes/${id}/corroboraciones`, { como, cuerpo: { ubicacion } });

describe("limite por cuenta: reportes por hora", () => {
  it("el cuarto reporte en una hora da 429 limite_horario y no se guarda", async () => {
    const m = montar();
    for (let i = 0; i < maxReportesPorVentana; i += 1) {
      expect((await publicar(m, "ana", { coordenada: zona(i) })).status).toBe(201);
      m.avanzar(60_000);
    }

    const r = await publicar(m, "ana", { coordenada: zona(maxReportesPorVentana) });
    expect(r.status).toBe(429);
    expect(r.json).toMatchObject({ ok: false, codigo: "limite_horario", proximoPermitidoEn: T0 + ventanaMs });
    expect(m.repo.reportes.size).toBe(maxReportesPorVentana);

    // El limite es por cuenta: otro vecino si puede.
    expect((await publicar(m, "beto", { coordenada: zona(8) })).status).toBe(201);
  });

  it("al cumplirse la hora del mas antiguo vuelve a permitir", async () => {
    const m = montar();
    for (let i = 0; i < maxReportesPorVentana; i += 1) await publicar(m, "ana", { coordenada: zona(i) });
    m.avanzar(ventanaMs - 1);
    expect((await publicar(m, "ana", { coordenada: zona(5) })).json.codigo).toBe("limite_horario");
    m.avanzar(1);
    expect((await publicar(m, "ana", { coordenada: zona(5) })).status).toBe(201);
  });
});

describe("limite por zona: espera de 15 minutos", () => {
  it("un segundo reporte en la misma zona antes de tiempo da 429 zona_en_espera", async () => {
    const m = montar();
    expect((await publicar(m, "ana")).status).toBe(201);
    m.avanzar(esperaMismaZonaMs - 1);

    const r = await publicar(m, "ana");
    expect(r.status).toBe(429);
    expect(r.json).toMatchObject({ codigo: "zona_en_espera", proximoPermitidoEn: T0 + esperaMismaZonaMs });
    expect(m.repo.reportes.size).toBe(1);

    m.avanzar(1);
    expect((await publicar(m, "ana")).status).toBe(201);
  });

  it("cambiar la etiqueta de la zona a mano no salta la espera", async () => {
    const m = montar();
    await publicar(m, "ana");
    m.avanzar(60_000);
    const r = await publicar(m, "ana", { zonaNombreManual: "Barranco" });
    expect(r.json.codigo).toBe("zona_en_espera");
  });
});

describe("corroboracion automatica entre reportes", () => {
  it("muchos vecinos en la misma cuadra se confirman en la misma escritura del aviso (ADR-163)", async () => {
    const m = montar();
    let sueltas = 0;
    const agregar = m.repo.agregarCorroboracion.bind(m.repo);
    m.repo.agregarCorroboracion = (...args) => {
      sueltas += 1;
      return agregar(...args);
    };
    for (let i = 0; i < 12; i += 1) {
      const r = await pedir(m, "POST", "/api/reportes", { como: `vecino${i}`, ip: `10.0.0.${i}`, cuerpo: reporteValido() });
      expect(r.status).toBe(201);
      expect(r.json.corroboro).toHaveLength(i);
      expect((r.json.reporte as { corroboraciones: number }).corroboraciones).toBe(i);
    }
    expect(sueltas).toBe(0);
  });

  it("un reporte de otro autor cerca y a tiempo corrobora al previo y queda confirmado", async () => {
    const m = montar();
    const idAna = idDe(await publicar(m, "ana"));
    m.avanzar(ventanaCorroboracionMs); // el limite exacto todavia cuenta

    const b = await publicar(m, "beto", { coordenada: DENTRO });
    expect(b.status).toBe(201);
    expect(b.json.corroboro).toEqual([idAna]);
    expect(b.json.reporte).toMatchObject({ corroboraciones: 1 });
    expect(b.json.reporte).not.toHaveProperty("recompensa");

    const lista = await pedir(m, "GET", "/api/reportes", { como: "ana" });
    const deAna = (lista.json.reportes as Array<{ id: string }>).find((r) => r.id === idAna);
    expect(deAna).toMatchObject({ corroboraciones: 1, esMio: true, corroboradoPorMi: false });
  });

  it.each([
    ["de otra categoria", { categoria: "infraestructura" }, 60_000],
    ["a mas de 300 m", { coordenada: FUERA }, 60_000],
    ["pasados 30 minutos", {}, ventanaCorroboracionMs + 1],
  ])("no corrobora un reporte %s", async (_caso, extra, espera) => {
    const m = montar();
    await publicar(m, "ana");
    m.avanzar(espera);
    const b = await publicar(m, "beto", extra);
    expect(b.status).toBe(201);
    expect(b.json.corroboro).toEqual([]);
    expect(b.json.reporte).toMatchObject({ corroboraciones: 0 });
    expect(m.repo.corroboraciones).toHaveLength(0);
  });

  it("los reportes propios no se corroboran entre si", async () => {
    const m = montar();
    await publicar(m, "ana");
    m.avanzar(esperaMismaZonaMs);
    const segundo = await publicar(m, "ana");
    expect(segundo.json.corroboro).toEqual([]);
    expect(m.repo.corroboraciones).toHaveLength(0);
  });
});

describe("corroboracion manual", () => {
  async function conReporteDeAna() {
    const m = montar();
    const id = idDe(await publicar(m, "ana"));
    return { m, id };
  }

  it("dentro de 300 m se acepta", async () => {
    const { m, id } = await conReporteDeAna();
    const r = await corroborar(m, id, "beto", DENTRO);
    expect(r.status).toBe(200);
    expect(r.json.reporte).toMatchObject({ corroboraciones: 1, corroboradoPorMi: true });
  });

  it.each([
    ["a mas de 300 m", "beto", FUERA, 422, "demasiado_lejos"],
    ["sin ubicacion", "beto", null, 422, "sin_ubicacion"],
    ["el propio reporte", "ana", MIRAFLORES, 403, "es_tuyo"],
  ])("rechaza %s", async (_caso, como, ubicacion, status, codigo) => {
    const { m, id } = await conReporteDeAna();
    const r = await corroborar(m, id, como, ubicacion);
    expect(r.status).toBe(status);
    expect(r.json).toMatchObject({ ok: false, codigo });
    expect(m.repo.corroboraciones).toHaveLength(0);
  });

  it("rechaza corroborar dos veces con 409 ya_corroboraste", async () => {
    const { m, id } = await conReporteDeAna();
    expect((await corroborar(m, id, "beto", MIRAFLORES)).status).toBe(200);
    const r = await corroborar(m, id, "beto", MIRAFLORES);
    expect(r.status).toBe(409);
    expect(r.json.codigo).toBe("ya_corroboraste");
    expect(m.repo.corroboraciones).toHaveLength(1);
  });

  it("quien ya corroboro al publicar su propio reporte tampoco puede repetir", async () => {
    const { m, id } = await conReporteDeAna();
    await publicar(m, "beto"); // corrobora automaticamente al de Ana
    expect((await corroborar(m, id, "beto", MIRAFLORES)).json.codigo).toBe("ya_corroboraste");
  });
});
