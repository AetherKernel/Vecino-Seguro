import { describe, expect, it } from "vitest";
import { MODERACION_API, MOTIVOS_DENUNCIA } from "../../src/lib/api/contrato";
import { MIRAFLORES, montar, pedir, reporteValido, T0, type Montaje } from "./pruebas/ayudas";

async function conReporteDeAna() {
  const m = montar();
  const r = await pedir(m, "POST", "/api/reportes", { como: "ana", cuerpo: reporteValido() });
  return { m, id: (r.json.reporte as { id: string }).id };
}

const denunciar = (m: Montaje, id: string, como: string, extra: Record<string, unknown> = {}) =>
  pedir(m, "POST", `/api/reportes/${id}/denuncias`, {
    como,
    cuerpo: { motivo: "falso_o_enganoso", detalle: null, ...extra },
  });

/** Denuncian tantos vecinos distintos como pide el umbral. */
async function ocultar(m: Montaje, id: string): Promise<void> {
  for (let i = 0; i < MODERACION_API.umbralOcultar; i += 1) await denunciar(m, id, `d${i.toString()}`);
}

const listar = async (m: Montaje, como?: string) =>
  (await pedir(m, "GET", "/api/reportes", { como })).json.reportes as Array<{ id: string; oculto: boolean }>;

describe("POST /api/reportes/:id/denuncias", () => {
  it("registra la denuncia; al tercer denunciante distinto oculta el aviso", async () => {
    const { m, id } = await conReporteDeAna();
    const uno = await denunciar(m, id, "beto", { detalle: "No paso nada ahi" });
    expect(uno.status).toBe(201);
    expect(uno.json).toEqual({ ok: true, oculto: false });
    expect((await denunciar(m, id, "carla")).json.oculto).toBe(false);
    expect((await denunciar(m, id, "dani")).json.oculto).toBe(true);
    expect(m.repo.denuncias).toHaveLength(3);
    expect(m.repo.denuncias[0]).toMatchObject({ motivo: "falso_o_enganoso", detalle: "No paso nada ahi", creadoEn: T0 });
  });

  it.each(MOTIVOS_DENUNCIA)("acepta el motivo %s", async (motivo) => {
    const { m, id } = await conReporteDeAna();
    expect((await denunciar(m, id, "beto", { motivo })).status).toBe(201);
  });

  it("repetirla o denunciar el propio da 409 denuncia_repetida", async () => {
    const { m, id } = await conReporteDeAna();
    await denunciar(m, id, "beto");
    for (const como of ["beto", "ana"]) {
      const r = await denunciar(m, id, como);
      expect(r.status, como).toBe(409);
      expect(r.json.codigo, como).toBe("denuncia_repetida");
    }
    expect(m.repo.denuncias).toHaveLength(1);
  });

  it.each([
    ["motivo desconocido", { motivo: "no_me_gusta" }],
    ["detalle demasiado largo", { detalle: "x".repeat(MODERACION_API.detalleMax + 1) }],
    ["detalle que no es texto", { detalle: 5 }],
    ["un campo extra", { denunciante: "otro" }],
  ])("rechaza %s con 400", async (_caso, extra) => {
    const { m, id } = await conReporteDeAna();
    const r = await denunciar(m, id, "beto", extra);
    expect(r.status).toBe(400);
    expect(r.json.codigo).toBe("entrada_invalida");
    expect(m.repo.denuncias).toHaveLength(0);
  });

  it("sin sesion 401 y aviso inexistente 404", async () => {
    const { m, id } = await conReporteDeAna();
    const sin = await pedir(m, "POST", `/api/reportes/${id}/denuncias`, { cuerpo: { motivo: "spam", detalle: null } });
    expect(sin.status).toBe(401);
    expect((await denunciar(m, "no-existe", "beto")).status).toBe(404);
  });

  it("limita la frecuencia por sesion", async () => {
    const { m, id } = await conReporteDeAna();
    for (let i = 0; i < 10; i += 1) await denunciar(m, id, "beto");
    const r = await denunciar(m, id, "beto");
    expect(r.status).toBe(429);
    expect(r.json.codigo).toBe("limite_tasa");
  });
});

describe("avisos ocultos", () => {
  it("salen del listado publico; su autor los sigue viendo marcados", async () => {
    const { m, id } = await conReporteDeAna();
    await ocultar(m, id);

    expect(await listar(m)).toEqual([]);
    expect(await listar(m, "beto")).toEqual([]);
    expect(await listar(m, "ana")).toMatchObject([{ id, oculto: true }]);

    const misDatos = await pedir(m, "GET", "/api/mis-datos", { como: "ana" });
    expect(misDatos.json.reportes).toMatchObject([{ id, oculto: true }]);
  });

  it("no se pueden corroborar ni corroboran automaticamente", async () => {
    const { m, id } = await conReporteDeAna();
    await ocultar(m, id);

    const manual = await pedir(m, "POST", `/api/reportes/${id}/corroboraciones`, {
      como: "beto",
      cuerpo: { ubicacion: MIRAFLORES },
    });
    expect(manual.status).toBe(404);

    const nuevo = await pedir(m, "POST", "/api/reportes", { como: "carla", cuerpo: reporteValido() });
    expect(nuevo.json.corroboro).toEqual([]);
    expect(m.repo.corroboraciones).toHaveLength(0);
  });

  it("siguen contando para los limites de su autor", async () => {
    const { m, id } = await conReporteDeAna();
    await ocultar(m, id);
    m.avanzar(60_000);
    const r = await pedir(m, "POST", "/api/reportes", { como: "ana", cuerpo: reporteValido() });
    expect(r.json.codigo).toBe("zona_en_espera");
  });
});

describe("mis-datos incluye denuncias y consentimiento", () => {
  it("los exporta y DELETE los borra (Borrar mi cuenta)", async () => {
    const { m, id } = await conReporteDeAna();
    await pedir(m, "PUT", "/api/consentimiento", {
      como: "beto",
      cuerpo: {
        versionTerminos: m.repo.consentimientoPorDefecto?.versionTerminos,
        notificaciones: true,
        correoNovedades: false,
      },
    });
    await denunciar(m, id, "beto", { motivo: "spam", detalle: "Publicidad repetida" });

    const antes = await pedir(m, "GET", "/api/mis-datos", { como: "beto" });
    expect(antes.json.denuncias).toEqual([
      { reporteId: id, motivo: "spam", detalle: "Publicidad repetida", creadoEn: T0 },
    ]);
    expect(antes.json.consentimiento).toMatchObject({ notificaciones: true, aceptadoEn: T0 });

    expect((await pedir(m, "DELETE", "/api/mis-datos", { como: "beto" })).status).toBe(200);
    expect(m.repo.denuncias).toHaveLength(0);
    expect(m.repo.consentimientos.size).toBe(0);
    const despues = await pedir(m, "GET", "/api/mis-datos", { como: "beto" });
    expect(despues.json).toMatchObject({ denuncias: [], consentimiento: null });
  });
});
