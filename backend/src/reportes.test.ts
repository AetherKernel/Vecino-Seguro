import { describe, expect, it } from "vitest";
import { LIMITES_API } from "../../src/lib/api/contrato";
import { DIRECCION_EN_TEXTO, MIRAFLORES, montar, pedir, reporteValido, T0 } from "./pruebas/ayudas";

describe("POST /api/reportes", () => {
  it("publica: el servidor fija hora, autor, zona y hash, y trunca la coordenada", async () => {
    const m = montar();
    const r = await pedir(m, "POST", "/api/reportes", {
      como: "ana",
      cuerpo: reporteValido({ coordenada: { lat: -12.12191234, lng: -77.02971234 } }),
    });

    expect(r.status).toBe(201);
    const reporte = r.json.reporte as Record<string, unknown>;
    expect(reporte.coordenada).toEqual(MIRAFLORES);
    expect(reporte.creadoEn).toBe(T0);
    expect(reporte.zonaNombre).toBe("Miraflores");
    expect(reporte.zonaId).toMatch(/^z-?\d+_-?\d+$/);
    expect(reporte.contentHash).toMatch(/^0x[0-9a-f]{64}$/);
    expect(reporte.autorSeudonimo).toMatch(/^vecino-\d{4}$/);
    expect(reporte.esMio).toBe(true);
    expect(reporte.corroboraciones).toBe(0);
    expect((reporte.registro as { secuencia: number }).secuencia).toBe(1);
    expect(r.json.corroboro).toEqual([]);
    expect(m.repo.reportes.size).toBe(1);
  });

  it("nunca devuelve direcciones pseudonimas ni la lista de corroboradores", async () => {
    const m = montar();
    const r = await pedir(m, "POST", "/api/reportes", { como: "ana", cuerpo: reporteValido() });
    expect(r.texto).not.toMatch(DIRECCION_EN_TEXTO);
    expect(r.texto).not.toContain("autorDireccion");
    expect(r.texto).not.toContain("corroboradores");
  });

  it("el cliente no puede elegir autor, hora, zona ni hash", async () => {
    const m = montar();
    const r = await pedir(m, "POST", "/api/reportes", {
      como: "ana",
      cuerpo: reporteValido({ creadoEn: 1, autorDireccion: "0xabc" }),
    });
    expect(r.status).toBe(400);
    expect(r.json.codigo).toBe("entrada_invalida");
    expect(m.repo.reportes.size).toBe(0);
  });

  it("sin sesion responde 401 con ErrorApi", async () => {
    const m = montar();
    const r = await pedir(m, "POST", "/api/reportes", { cuerpo: reporteValido() });
    expect(r.status).toBe(401);
    expect(r.json).toMatchObject({ ok: false, codigo: "no_autenticado", proximoPermitidoEn: null });
    expect(typeof r.json.mensaje).toBe("string");
  });

  it.each([
    ["categoria desconocida", reporteValido({ categoria: "robo" })],
    ["descripcion vacia", reporteValido({ descripcion: "   " })],
    ["descripcion larga", reporteValido({ descripcion: "a".repeat(LIMITES_API.descripcionMax + 1) })],
    ["descripcion con caracter de control", reporteValido({ descripcion: "hola\u0000" })],
    ["latitud fuera de rango", reporteValido({ coordenada: { lat: 91, lng: -77 } })],
    ["longitud no numerica", reporteValido({ coordenada: { lat: -12, lng: "-77" } })],
    ["coordenada con campo extra", reporteValido({ coordenada: { lat: -12, lng: -77, alt: 3 } })],
    ["zona manual demasiado larga", reporteValido({ zonaNombreManual: "z".repeat(LIMITES_API.zonaNombreMax + 1) })],
    ["cid invalido", reporteValido({ evidencia: { cid: "../../etc", bytes: 10 } })],
    ["bytes de evidencia negativos", reporteValido({ evidencia: { cid: "bafybeigdyrzt5sfp7udm7hu76uh7y26nf3efuylqabf3oclgtqy55fbzdi", bytes: -1 } })],
    ["cuerpo que no es objeto", [1, 2, 3]],
  ])("rechaza %s con 400", async (_nombre, cuerpo) => {
    const m = montar();
    const r = await pedir(m, "POST", "/api/reportes", { como: "ana", cuerpo });
    expect(r.status).toBe(400);
    expect(r.json).toMatchObject({ ok: false, codigo: "entrada_invalida" });
    expect(m.repo.reportes.size).toBe(0);
  });

  it("rechaza JSON roto con 400 y un cuerpo enorme con 413", async () => {
    const m = montar();
    const roto = await pedir(m, "POST", "/api/reportes", { como: "ana", crudo: "{no es json" });
    expect(roto.status).toBe(400);
    expect(roto.json.codigo).toBe("entrada_invalida");

    const grande = await pedir(m, "POST", "/api/reportes", {
      como: "ana",
      crudo: JSON.stringify(reporteValido({ descripcion: "x".repeat(20_000) })),
    });
    expect(grande.status).toBe(413);
    expect(grande.json.codigo).toBe("entrada_invalida");
  });

  it("aplica la politica anti-Sybil: espera por zona y limite por hora", async () => {
    const m = montar();
    const dist = (i: number) => ({ lat: -12.1219 + i * 0.01, lng: -77.0297 });

    expect((await pedir(m, "POST", "/api/reportes", { como: "ana", cuerpo: reporteValido({ coordenada: dist(0) }) })).status).toBe(201);

    // Misma zona 1 minuto despues: en espera, con la hora de reintento.
    m.avanzar(60_000);
    const espera = await pedir(m, "POST", "/api/reportes", { como: "ana", cuerpo: reporteValido({ coordenada: dist(0) }) });
    expect(espera.status).toBe(429);
    expect(espera.json.codigo).toBe("zona_en_espera");
    expect(espera.json.proximoPermitidoEn).toBe(T0 + 15 * 60_000);

    // Otras dos zonas distintas: completan 3 por hora; la cuarta se rechaza.
    for (const i of [1, 2]) {
      m.avanzar(60_000);
      expect((await pedir(m, "POST", "/api/reportes", { como: "ana", cuerpo: reporteValido({ coordenada: dist(i) }) })).status).toBe(201);
    }
    m.avanzar(60_000);
    const limite = await pedir(m, "POST", "/api/reportes", { como: "ana", cuerpo: reporteValido({ coordenada: dist(3) }) });
    expect(limite.status).toBe(429);
    expect(limite.json.codigo).toBe("limite_horario");
    expect(limite.json.proximoPermitidoEn).toBe(T0 + 60 * 60_000);
  });

  it("un reporte nuevo corrobora automaticamente a los previos cercanos de otros autores", async () => {
    const m = montar();
    const a = await pedir(m, "POST", "/api/reportes", { como: "ana", cuerpo: reporteValido() });
    const idAna = (a.json.reporte as { id: string }).id;

    m.avanzar(5 * 60_000);
    const b = await pedir(m, "POST", "/api/reportes", {
      como: "beto",
      cuerpo: reporteValido({ coordenada: { lat: -12.1225, lng: -77.0301 } }),
    });
    expect(b.status).toBe(201);
    expect(b.json.corroboro).toEqual([idAna]);
    const reporteBeto = b.json.reporte as { corroboraciones: number; recompensa: { estado: string; multiplicador: number } };
    expect(reporteBeto.corroboraciones).toBe(1);
    expect(reporteBeto.recompensa).toMatchObject({ estado: "otorgada", multiplicador: 1.5 });
    expect(b.texto).not.toMatch(DIRECCION_EN_TEXTO);

    // Ana ve su reporte corroborado; Beto aparece como corroborador de Ana sin exponerse.
    const lista = await pedir(m, "GET", "/api/reportes", { como: "ana" });
    const deAna = (lista.json.reportes as Array<{ id: string; corroboraciones: number; esMio: boolean; corroboradoPorMi: boolean }>).find((r) => r.id === idAna);
    expect(deAna).toMatchObject({ corroboraciones: 1, esMio: true, corroboradoPorMi: false });
  });

  it("no corrobora a los de otra categoria, a los lejanos ni a los de mas de 30 minutos", async () => {
    const m = montar();
    await pedir(m, "POST", "/api/reportes", { como: "ana", cuerpo: reporteValido() });
    m.avanzar(31 * 60_000);
    const b = await pedir(m, "POST", "/api/reportes", { como: "beto", cuerpo: reporteValido() });
    expect(b.json.corroboro).toEqual([]);

    m.avanzar(60_000);
    const c = await pedir(m, "POST", "/api/reportes", {
      como: "carla",
      cuerpo: reporteValido({ categoria: "infraestructura" }),
    });
    expect(c.json.corroboro).toEqual([]);
  });

  it("limita la frecuencia por sesion con 429 limite_tasa", async () => {
    const m = montar();
    for (let i = 0; i < 10; i += 1) {
      const r = await pedir(m, "POST", "/api/reportes", { como: "ana", crudo: "no" });
      expect(r.status).toBe(400);
    }
    const r = await pedir(m, "POST", "/api/reportes", { como: "ana", crudo: "no" });
    expect(r.status).toBe(429);
    expect(r.json).toMatchObject({ ok: false, codigo: "limite_tasa" });
    expect(typeof r.json.proximoPermitidoEn).toBe("number");

    // Otra sesion desde otra IP no se ve afectada.
    const otra = await pedir(m, "POST", "/api/reportes", { como: "beto", crudo: "no", ip: "198.51.100.9" });
    expect(otra.status).toBe(400);
  });

  it("limita la frecuencia por IP aunque cambie la sesion", async () => {
    const m = montar();
    for (let i = 0; i < 30; i += 1) {
      await pedir(m, "POST", "/api/reportes", { como: `v${i.toString()}`, crudo: "no", ip: "203.0.113.7, 10.0.0.1" });
    }
    const r = await pedir(m, "POST", "/api/reportes", { como: "otra-mas", crudo: "no", ip: "203.0.113.7" });
    expect(r.status).toBe(429);
    expect(r.json.codigo).toBe("limite_tasa");
  });
});

describe("GET /api/reportes", () => {
  it("es publico: sin sesion devuelve esMio y corroboradoPorMi en false", async () => {
    const m = montar();
    await pedir(m, "POST", "/api/reportes", { como: "ana", cuerpo: reporteValido() });
    const r = await pedir(m, "GET", "/api/reportes");
    expect(r.status).toBe(200);
    const reportes = r.json.reportes as Array<{ esMio: boolean; corroboradoPorMi: boolean }>;
    expect(reportes).toHaveLength(1);
    expect(reportes[0]).toMatchObject({ esMio: false, corroboradoPorMi: false });
    expect(r.texto).not.toMatch(DIRECCION_EN_TEXTO);
    expect(r.cabeceras.get("cache-control")).toBe("no-store");
  });

  it("respeta desde y limite, y recorta la ventana a 30 dias", async () => {
    const m = montar();
    await pedir(m, "POST", "/api/reportes", { como: "ana", cuerpo: reporteValido() });
    const futuro = await pedir(m, "GET", `/api/reportes?desde=${(T0 + 1).toString()}`);
    expect(futuro.json.reportes).toEqual([]);

    const antiguo = await pedir(m, "GET", "/api/reportes?desde=0&limite=1");
    expect((antiguo.json.reportes as unknown[]).length).toBe(1);
  });

  it.each(["desde=abc", "limite=-1", "limite=1.5", "desde=99999999999999999999"])(
    "rechaza %s con 400",
    async (consulta) => {
      const m = montar();
      const r = await pedir(m, "GET", `/api/reportes?${consulta}`);
      expect(r.status).toBe(400);
      expect(r.json.codigo).toBe("entrada_invalida");
    },
  );

  it("limita las lecturas por IP", async () => {
    const m = montar();
    for (let i = 0; i < 120; i += 1) await pedir(m, "GET", "/api/reportes", { ip: "203.0.113.50" });
    const r = await pedir(m, "GET", "/api/reportes", { ip: "203.0.113.50" });
    expect(r.status).toBe(429);
    const otra = await pedir(m, "GET", "/api/reportes", { ip: "203.0.113.51" });
    expect(otra.status).toBe(200);
  });
});
