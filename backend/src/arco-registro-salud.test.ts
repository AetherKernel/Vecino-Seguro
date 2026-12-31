import { describe, expect, it } from "vitest";
import { DIRECCION_EN_TEXTO, montar, pedir, reporteValido } from "./pruebas/ayudas";

describe("GET/DELETE /api/mis-datos", () => {
  it("exporta lo de quien consulta, con su alias, sin direcciones", async () => {
    const m = montar();
    const a = await pedir(m, "POST", "/api/reportes", { como: "ana", cuerpo: reporteValido() });
    const idAna = (a.json.reporte as { id: string }).id;
    await pedir(m, "POST", `/api/reportes/${idAna}/corroboraciones`, {
      como: "beto",
      cuerpo: { ubicacion: { lat: -12.1219, lng: -77.0297 } },
    });

    const ana = await pedir(m, "GET", "/api/mis-datos", { como: "ana" });
    expect(ana.status).toBe(200);
    expect(ana.json.autorSeudonimo).toMatch(/^vecino-\d{4}(-\d{4})?$/);
    expect(ana.json.reportes).toHaveLength(1);
    expect(ana.json.corroboraciones).toEqual([]);
    expect(ana.texto).not.toMatch(DIRECCION_EN_TEXTO);

    const beto = await pedir(m, "GET", "/api/mis-datos", { como: "beto" });
    expect(beto.json.reportes).toEqual([]);
    expect(beto.json.corroboraciones).toEqual([{ reporteId: idAna, creadoEn: expect.any(Number) as number }]);
  });

  it("sin sesion responde 401", async () => {
    const m = montar();
    expect((await pedir(m, "GET", "/api/mis-datos")).status).toBe(401);
    expect((await pedir(m, "DELETE", "/api/mis-datos")).status).toBe(401);
  });

  it("DELETE borra todo de verdad y cuenta lo borrado", async () => {
    const m = montar();
    const a = await pedir(m, "POST", "/api/reportes", { como: "ana", cuerpo: reporteValido() });
    const idAna = (a.json.reporte as { id: string }).id;
    await pedir(m, "POST", `/api/reportes/${idAna}/corroboraciones`, {
      como: "beto",
      cuerpo: { ubicacion: { lat: -12.1219, lng: -77.0297 } },
    });

    const r = await pedir(m, "DELETE", "/api/mis-datos", { como: "ana" });
    expect(r.status).toBe(200);
    expect(r.json).toEqual({ ok: true, reportesBorrados: 1, corroboracionesBorradas: 1 });
    expect(m.repo.reportes.size).toBe(0);
    expect(m.repo.corroboraciones).toHaveLength(0);

    const otra = await pedir(m, "GET", "/api/mis-datos", { como: "ana" });
    expect(otra.json.reportes).toEqual([]);
  });

  it("limita la frecuencia por sesion", async () => {
    const m = montar();
    for (let i = 0; i < 10; i += 1) await pedir(m, "GET", "/api/mis-datos", { como: "ana" });
    const r = await pedir(m, "GET", "/api/mis-datos", { como: "ana" });
    expect(r.status).toBe(429);
    expect(r.json.codigo).toBe("limite_tasa");
  });
});

describe("GET /api/registro", () => {
  it("es publico, devuelve la cadena y la cabeza, sin datos personales", async () => {
    const m = montar();
    await pedir(m, "POST", "/api/reportes", { como: "ana", cuerpo: reporteValido() });
    const r = await pedir(m, "GET", "/api/registro");
    expect(r.status).toBe(200);
    expect(r.json.cabeza).toBe(1);
    const [entrada] = r.json.entradas as Array<Record<string, unknown>>;
    expect(entrada).toMatchObject({ secuencia: 1, tipo: "reporte" });
    expect(entrada?.hashEntrada).toMatch(/^0x[0-9a-f]{64}$/);
    expect(r.texto).not.toMatch(DIRECCION_EN_TEXTO);
  });

  it("pagina con desde y limite; la cadena enlaza cada entrada con la anterior", async () => {
    const m = montar();
    const dist = (i: number) => ({ lat: -12.1219 + i * 0.01, lng: -77.0297 });
    for (let i = 0; i < 3; i += 1) {
      await pedir(m, "POST", "/api/reportes", { como: "ana", cuerpo: reporteValido({ coordenada: dist(i) }) });
      m.avanzar(1000);
    }
    const pagina = await pedir(m, "GET", "/api/registro?desde=2&limite=1");
    const entradas = pagina.json.entradas as Array<{ secuencia: number; hashAnterior: string }>;
    expect(entradas.map((e) => e.secuencia)).toEqual([2]);
    expect(entradas[0]?.hashAnterior).toBe(m.repo.registro[0]?.hashEntrada);
    expect(pagina.json.cabeza).toBe(3);
  });

  it.each(["desde=0", "limite=0", "limite=x"])("%s: se ajusta o se rechaza, nunca revienta", async (consulta) => {
    const m = montar();
    const r = await pedir(m, "GET", `/api/registro?${consulta}`);
    expect([200, 400]).toContain(r.status);
    if (r.status === 400) expect(r.json.codigo).toBe("entrada_invalida");
  });

  it("limita las lecturas por IP", async () => {
    const m = montar();
    for (let i = 0; i < 120; i += 1) await pedir(m, "GET", "/api/registro", { ip: "203.0.113.60" });
    expect((await pedir(m, "GET", "/api/registro", { ip: "203.0.113.60" })).status).toBe(429);
  });
});

describe("GET /api/salud", () => {
  it("200 con la base viva y sin pedir sesion ni cuota", async () => {
    const m = montar();
    for (let i = 0; i < 200; i += 1) await pedir(m, "GET", "/api/salud");
    const r = await pedir(m, "GET", "/api/salud");
    expect(r.status).toBe(200);
    expect(r.json).toEqual({ ok: true, baseDeDatos: true, version: "prueba" });
  });

  it("503 si la base no responde, tanto si dice que no como si lanza", async () => {
    const m = montar();
    m.repo.saludable = false;
    const r = await pedir(m, "GET", "/api/salud");
    expect(r.status).toBe(503);
    expect(r.json).toMatchObject({ ok: false, baseDeDatos: false });

    m.repo.salud = () => Promise.reject(new Error("caida"));
    expect((await pedir(m, "GET", "/api/salud")).status).toBe(503);
  });
});

describe("transversales", () => {
  it("pone cabeceras de seguridad y ningun CORS", async () => {
    const m = montar();
    const r = await pedir(m, "GET", "/api/salud", { cabeceras: { origin: "https://malo.example" } });
    expect(r.cabeceras.get("x-content-type-options")).toBe("nosniff");
    expect(r.cabeceras.get("x-frame-options")).toBe("DENY");
    expect(r.cabeceras.get("referrer-policy")).toBe("no-referrer");
    expect(r.cabeceras.get("content-security-policy")).toContain("default-src 'none'");
    expect(r.cabeceras.get("strict-transport-security")).toContain("max-age=");
    expect(r.cabeceras.get("access-control-allow-origin")).toBeNull();

    const pre = await pedir(m, "OPTIONS", "/api/reportes", { cabeceras: { origin: "https://malo.example", "access-control-request-method": "POST" } });
    expect(pre.cabeceras.get("access-control-allow-origin")).toBeNull();
  });

  it("rutas desconocidas responden ErrorApi 404", async () => {
    const m = montar();
    const r = await pedir(m, "GET", "/api/gas");
    expect(r.status).toBe(404);
    expect(r.json).toMatchObject({ ok: false, codigo: "no_encontrado" });
  });

  it("un fallo interno responde 500 sin filtrar el mensaje y se registra sin datos", async () => {
    const m = montar();
    m.repo.versionDeReportes = () => Promise.reject(Object.assign(new Error("password=hunter2 en la fila de ana"), { code: "XX000" }));
    const r = await pedir(m, "GET", "/api/reportes");
    expect(r.status).toBe(500);
    expect(r.json).toMatchObject({ ok: false, codigo: "error_interno" });
    expect(r.texto).not.toContain("hunter2");
    const error = m.logs.find((l) => l.evento === "error_interno");
    expect(error).toMatchObject({ nivel: "error", codigo: "XX000" });
    expect(JSON.stringify(m.logs)).not.toContain("hunter2");
  });

  it("los logs son JSON sin IP, sin cookies y sin ids de sesion", async () => {
    const m = montar();
    await pedir(m, "POST", "/api/reportes", { como: "ana-privada", cuerpo: reporteValido(), ip: "203.0.113.77", cabeceras: { cookie: "authjs.session-token=secreto" } });
    const texto = JSON.stringify(m.logs);
    expect(m.logs.length).toBeGreaterThan(0);
    expect(texto).not.toContain("203.0.113.77");
    expect(texto).not.toContain("ana-privada");
    expect(texto).not.toContain("secreto");
    expect(m.logs[0]).toMatchObject({ evento: "peticion", metodo: "POST", ruta: "/api/reportes", status: 201 });
  });

  it("las claves de cuota no llevan la IP ni el correo en claro", async () => {
    const m = montar();
    await pedir(m, "GET", "/api/registro", { ip: "203.0.113.88" });
    await pedir(m, "POST", "/api/reportes", { como: "ana", cuerpo: reporteValido(), ip: "203.0.113.88" });
    const claves = m.repo.clavesDeCuota().join(" ");
    expect(claves).not.toContain("203.0.113.88");
    expect(claves).toMatch(/ip:[0-9a-f]{32}:registro/);
  });
});
