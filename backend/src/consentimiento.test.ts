import { describe, expect, it } from "vitest";
import { VERSION_TERMINOS } from "../../src/lib/api/contrato";
import { MIRAFLORES, montar, pedir, reporteValido, T0, type Montaje } from "./pruebas/ayudas";

const RUTA = "/api/consentimiento";
const acepta = (extra: Record<string, unknown> = {}) => ({
  versionTerminos: VERSION_TERMINOS,
  notificaciones: false,
  correoNovedades: false,
  ...extra,
});
const aceptar = (m: Montaje, como: string, extra: Record<string, unknown> = {}) =>
  pedir(m, "PUT", RUTA, { como, cuerpo: acepta(extra) });
const sinAceptar = () => montar({ consentimiento: false });

describe("GET /api/consentimiento", () => {
  it("antes de aceptar devuelve null y la version vigente", async () => {
    const m = sinAceptar();
    const r = await pedir(m, "GET", RUTA, { como: "ana" });
    expect(r.status).toBe(200);
    expect(r.json).toEqual({ ok: true, consentimiento: null, versionVigente: VERSION_TERMINOS });
  });

  it("exige sesion", async () => {
    expect((await pedir(sinAceptar(), "GET", RUTA)).status).toBe(401);
  });
});

describe("PUT /api/consentimiento", () => {
  it("guarda la version vigente con la fecha del servidor", async () => {
    const m = sinAceptar();
    const r = await aceptar(m, "ana", { notificaciones: true });
    expect(r.status).toBe(200);
    expect(r.json.consentimiento).toEqual(acepta({ notificaciones: true, aceptadoEn: T0 }));
    expect((await pedir(m, "GET", RUTA, { como: "ana" })).json.consentimiento).toEqual(r.json.consentimiento);
  });

  it("cambiar las opcionales conserva la fecha en que se acepto esa version", async () => {
    const m = sinAceptar();
    await aceptar(m, "ana", { correoNovedades: true });
    m.avanzar(86_400_000);
    const r = await aceptar(m, "ana");
    expect(r.json.consentimiento).toMatchObject({ aceptadoEn: T0, correoNovedades: false });
  });

  it.each([
    ["una version anterior", acepta({ versionTerminos: "2025-01-01-v0.1" })],
    ["una fecha puesta por el cliente", acepta({ aceptadoEn: 1 })],
    ["opcionales que no son booleanos", acepta({ notificaciones: "si" })],
    ["opcionales ausentes", { versionTerminos: VERSION_TERMINOS }],
  ])("rechaza %s con 400", async (_caso, cuerpo) => {
    const m = sinAceptar();
    const r = await pedir(m, "PUT", RUTA, { como: "ana", cuerpo });
    expect(r.status).toBe(400);
    expect(r.json.codigo).toBe("entrada_invalida");
    expect(m.repo.consentimientos.size).toBe(0);
  });

  it("exige sesion y limita la frecuencia", async () => {
    const m = sinAceptar();
    expect((await pedir(m, "PUT", RUTA, { cuerpo: acepta() })).status).toBe(401);
    for (let i = 0; i < 30; i += 1) await aceptar(m, "ana");
    expect((await aceptar(m, "ana")).status).toBe(429);
  });
});

describe("sin consentimiento vigente", () => {
  async function conReporteDeAna() {
    const m = sinAceptar();
    await aceptar(m, "ana");
    const r = await pedir(m, "POST", "/api/reportes", { como: "ana", cuerpo: reporteValido() });
    return { m, id: (r.json.reporte as { id: string }).id };
  }

  const acciones = (id: string) =>
    [
      ["publicar", "/api/reportes", reporteValido()],
      ["corroborar", `/api/reportes/${id}/corroboraciones`, { ubicacion: MIRAFLORES }],
      ["denunciar", `/api/reportes/${id}/denuncias`, { motivo: "spam", detalle: null }],
    ] as const;

  it("publicar, corroborar y denunciar responden 403 sin_consentimiento", async () => {
    const { m, id } = await conReporteDeAna();
    for (const [nombre, ruta, cuerpo] of acciones(id)) {
      const r = await pedir(m, "POST", ruta, { como: "beto", cuerpo });
      expect(r.status, nombre).toBe(403);
      expect(r.json, nombre).toMatchObject({ ok: false, codigo: "sin_consentimiento" });
    }
    expect(m.repo.reportes.size).toBe(1);
    expect(m.repo.corroboraciones).toHaveLength(0);
    expect(m.repo.denuncias).toHaveLength(0);
  });

  it("una version aceptada que ya no es la vigente tampoco vale", async () => {
    const { m, id } = await conReporteDeAna();
    m.repo.consentimientoPorDefecto = {
      versionTerminos: "2025-01-01-v0.1",
      aceptadoEn: T0,
      notificaciones: false,
      correoNovedades: false,
    };
    for (const [nombre, ruta, cuerpo] of acciones(id)) {
      const r = await pedir(m, "POST", ruta, { como: "beto", cuerpo });
      expect(r.json.codigo, nombre).toBe("sin_consentimiento");
    }
  });

  it("leer, exportar y borrar no lo exigen (derechos ARCO)", async () => {
    const m = sinAceptar();
    expect((await pedir(m, "GET", "/api/reportes")).status).toBe(200);
    expect((await pedir(m, "GET", "/api/mis-datos", { como: "beto" })).status).toBe(200);
    expect((await pedir(m, "DELETE", "/api/mis-datos", { como: "beto" })).status).toBe(200);
  });
});
