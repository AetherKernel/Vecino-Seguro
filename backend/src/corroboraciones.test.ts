import { describe, expect, it } from "vitest";
import { MIRAFLORES, montar, pedir, reporteValido, type Montaje } from "./pruebas/ayudas";

async function publicarComoAna(m: Montaje): Promise<string> {
  const r = await pedir(m, "POST", "/api/reportes", { como: "ana", cuerpo: reporteValido() });
  return (r.json.reporte as { id: string }).id;
}

describe("POST /api/reportes/:id/corroboraciones", () => {
  it("corrobora a menos de 300 m y sube el conteo y la recompensa", async () => {
    const m = montar();
    const id = await publicarComoAna(m);
    const r = await pedir(m, "POST", `/api/reportes/${id}/corroboraciones`, {
      como: "beto",
      cuerpo: { ubicacion: { lat: -12.1225, lng: -77.0301 } },
    });
    expect(r.status).toBe(200);
    const reporte = r.json.reporte as { corroboraciones: number; corroboradoPorMi: boolean; esMio: boolean; recompensa: { estado: string } };
    expect(reporte).toMatchObject({ corroboraciones: 1, corroboradoPorMi: true, esMio: false });
    expect(reporte.recompensa.estado).toBe("otorgada");
    expect(r.texto).not.toContain("corroboradores");
  });

  it("sin sesion responde 401", async () => {
    const m = montar();
    const id = await publicarComoAna(m);
    const r = await pedir(m, "POST", `/api/reportes/${id}/corroboraciones`, { cuerpo: { ubicacion: MIRAFLORES } });
    expect(r.status).toBe(401);
    expect(r.json.codigo).toBe("no_autenticado");
  });

  it("el autor no puede corroborar lo suyo (403 es_tuyo)", async () => {
    const m = montar();
    const id = await publicarComoAna(m);
    const r = await pedir(m, "POST", `/api/reportes/${id}/corroboraciones`, { como: "ana", cuerpo: { ubicacion: MIRAFLORES } });
    expect(r.status).toBe(403);
    expect(r.json.codigo).toBe("es_tuyo");
  });

  it("no se corrobora dos veces (409 ya_corroboraste)", async () => {
    const m = montar();
    const id = await publicarComoAna(m);
    const cuerpo = { ubicacion: MIRAFLORES };
    expect((await pedir(m, "POST", `/api/reportes/${id}/corroboraciones`, { como: "beto", cuerpo })).status).toBe(200);
    const r = await pedir(m, "POST", `/api/reportes/${id}/corroboraciones`, { como: "beto", cuerpo });
    expect(r.status).toBe(409);
    expect(r.json.codigo).toBe("ya_corroboraste");
  });

  it("exige ubicacion (422) y que este cerca (422 demasiado_lejos)", async () => {
    const m = montar();
    const id = await publicarComoAna(m);
    const sin = await pedir(m, "POST", `/api/reportes/${id}/corroboraciones`, { como: "beto", cuerpo: { ubicacion: null } });
    expect(sin.status).toBe(422);
    expect(sin.json.codigo).toBe("sin_ubicacion");

    const lejos = await pedir(m, "POST", `/api/reportes/${id}/corroboraciones`, {
      como: "beto",
      cuerpo: { ubicacion: { lat: -12.2, lng: -77.0 } },
    });
    expect(lejos.status).toBe(422);
    expect(lejos.json.codigo).toBe("demasiado_lejos");
  });

  it("rechaza entrada invalida y ids inexistentes", async () => {
    const m = montar();
    const id = await publicarComoAna(m);
    const mala = await pedir(m, "POST", `/api/reportes/${id}/corroboraciones`, {
      como: "beto",
      cuerpo: { ubicacion: { lat: "x", lng: 1 } },
    });
    expect(mala.status).toBe(400);

    const extra = await pedir(m, "POST", `/api/reportes/${id}/corroboraciones`, { como: "beto", cuerpo: { ubicacion: null, autor: "yo" } });
    expect(extra.status).toBe(400);

    const inexistente = await pedir(m, "POST", "/api/reportes/no-existe/corroboraciones", { como: "beto", cuerpo: { ubicacion: MIRAFLORES } });
    expect(inexistente.status).toBe(404);
    expect(inexistente.json.codigo).toBe("no_encontrado");

    const raro = await pedir(m, "POST", "/api/reportes/a.b/corroboraciones", { como: "beto", cuerpo: { ubicacion: MIRAFLORES } });
    expect(raro.status).toBe(400);
  });

  it("limita la frecuencia por sesion (429 limite_tasa)", async () => {
    const m = montar();
    const id = await publicarComoAna(m);
    for (let i = 0; i < 20; i += 1) {
      await pedir(m, "POST", `/api/reportes/${id}/corroboraciones`, { como: "beto", crudo: "no" });
    }
    const r = await pedir(m, "POST", `/api/reportes/${id}/corroboraciones`, { como: "beto", crudo: "no" });
    expect(r.status).toBe(429);
    expect(r.json.codigo).toBe("limite_tasa");
  });
});

describe("DELETE /api/reportes/:id", () => {
  it("el autor borra de verdad: desaparece el reporte y el registro anota la supresion", async () => {
    const m = montar();
    const id = await publicarComoAna(m);
    const r = await pedir(m, "DELETE", `/api/reportes/${id}`, { como: "ana" });
    expect(r.status).toBe(200);
    expect(r.json).toEqual({ ok: true });

    expect(m.repo.reportes.size).toBe(0);
    expect((await pedir(m, "GET", "/api/reportes")).json.reportes).toEqual([]);
    expect(m.repo.registro.map((e) => e.tipo)).toEqual(["reporte", "supresion"]);
  });

  it("borrar un reporte ajeno esta prohibido (403) y no lo toca", async () => {
    const m = montar();
    const id = await publicarComoAna(m);
    const r = await pedir(m, "DELETE", `/api/reportes/${id}`, { como: "beto" });
    expect(r.status).toBe(403);
    expect(r.json.codigo).toBe("prohibido");
    expect(m.repo.reportes.size).toBe(1);
  });

  it("sin sesion 401, inexistente 404, id invalido 400", async () => {
    const m = montar();
    const id = await publicarComoAna(m);
    expect((await pedir(m, "DELETE", `/api/reportes/${id}`)).status).toBe(401);
    expect((await pedir(m, "DELETE", "/api/reportes/nada", { como: "ana" })).status).toBe(404);
    expect((await pedir(m, "DELETE", "/api/reportes/a.b", { como: "ana" })).status).toBe(400);
    expect(m.repo.reportes.size).toBe(1);
  });

  it("limita la frecuencia de borrados por sesion", async () => {
    const m = montar();
    for (let i = 0; i < 10; i += 1) await pedir(m, "DELETE", "/api/reportes/nada", { como: "ana" });
    const r = await pedir(m, "DELETE", "/api/reportes/nada", { como: "ana" });
    expect(r.status).toBe(429);
    expect(r.json.codigo).toBe("limite_tasa");
  });
});
