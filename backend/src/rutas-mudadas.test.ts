import { describe, expect, it } from "vitest";
import { montar, pedir, T0 } from "./pruebas/ayudas";

const VINCULO = "vinculo-inadivinable-0123456789";
const SOBRE = { iv: "AAAAAAAAAAAAAAAA", datos: "c29icmUtY2lmcmFkbw" };

describe("circulo /api/circulo/:vinculoId", () => {
  it("sin sesion 401 con el mismo texto de antes, y ademas ErrorApi", async () => {
    const m = montar();
    for (const metodo of ["GET", "PUT", "DELETE"]) {
      const r = await pedir(m, metodo, `/api/circulo/${VINCULO}`, { cuerpo: metodo === "PUT" ? SOBRE : undefined });
      expect(r.status).toBe(401);
      expect(r.json).toMatchObject({ error: "El circulo pide una cuenta.", codigo: "no_autenticado", ok: false });
    }
  });

  it("vinculo invalido: 400 Vinculo invalido.", async () => {
    const m = montar();
    const r = await pedir(m, "GET", "/api/circulo/corto", { como: "ana" });
    expect(r.status).toBe(400);
    expect(r.json.error).toBe("Vinculo invalido.");
  });

  it("PUT guarda, GET lee con no-store y DELETE borra; misma forma de respuesta que antes", async () => {
    const m = montar();
    const vacio = await pedir(m, "GET", `/api/circulo/${VINCULO}`, { como: "ana" });
    expect(vacio.json).toEqual({ sobre: null, publicadoEn: null });

    const put = await pedir(m, "PUT", `/api/circulo/${VINCULO}`, { como: "ana", cuerpo: SOBRE });
    expect(put.status).toBe(200);
    expect(put.json).toEqual({ ok: true, efimero: false });

    const lee = await pedir(m, "GET", `/api/circulo/${VINCULO}`, { como: "beto" });
    expect(lee.json).toEqual({ sobre: SOBRE, publicadoEn: T0 });
    expect(lee.cabeceras.get("cache-control")).toBe("no-store");

    const borra = await pedir(m, "DELETE", `/api/circulo/${VINCULO}`, { como: "ana" });
    expect(borra.json).toEqual({ ok: true });
    expect((await pedir(m, "GET", `/api/circulo/${VINCULO}`, { como: "ana" })).json.sobre).toBeNull();
  });

  it("el sobre caduca: 300 s por defecto, y el TTL se acota entre 60 y 900 s", async () => {
    const m = montar();
    await pedir(m, "PUT", `/api/circulo/${VINCULO}`, { como: "ana", cuerpo: SOBRE });
    m.avanzar(299_000);
    expect((await pedir(m, "GET", `/api/circulo/${VINCULO}`, { como: "ana" })).json.sobre).not.toBeNull();
    m.avanzar(2_000);
    expect((await pedir(m, "GET", `/api/circulo/${VINCULO}`, { como: "ana" })).json.sobre).toBeNull();

    await pedir(m, "PUT", `/api/circulo/${VINCULO}`, { como: "ana", cuerpo: { ...SOBRE, ttlSegundos: 5 } });
    expect(m.repo.sobres.get(VINCULO)?.expiraEn).toBe(T0 + 301_000 + 60_000);
    await pedir(m, "PUT", `/api/circulo/${VINCULO}`, { como: "ana", cuerpo: { ...SOBRE, ttlSegundos: 99999 } });
    expect(m.repo.sobres.get(VINCULO)?.expiraEn).toBe(T0 + 301_000 + 900_000);
  });

  it("rechaza sobres malformados (400), ilegibles (400) y enormes (413)", async () => {
    const m = montar();
    const malo = await pedir(m, "PUT", `/api/circulo/${VINCULO}`, { como: "ana", cuerpo: { iv: "no valido!", datos: "abc" } });
    expect(malo.status).toBe(400);
    expect(malo.json.error).toBe("Sobre malformado.");

    const ilegible = await pedir(m, "PUT", `/api/circulo/${VINCULO}`, { como: "ana", crudo: "{" });
    expect(ilegible.status).toBe(400);
    expect(ilegible.json.error).toBe("Cuerpo ilegible.");

    const grande = await pedir(m, "PUT", `/api/circulo/${VINCULO}`, { como: "ana", cuerpo: { ...SOBRE, datos: "A".repeat(5000) } });
    expect(grande.status).toBe(413);
    expect(grande.json.error).toBe("Sobre demasiado grande.");
    expect(m.repo.sobres.size).toBe(0);
  });

  it("limita las escrituras a 12 por minuto y sesion", async () => {
    const m = montar();
    for (let i = 0; i < 12; i += 1) {
      expect((await pedir(m, "PUT", `/api/circulo/${VINCULO}`, { como: "ana", cuerpo: SOBRE })).status).toBe(200);
    }
    const r = await pedir(m, "PUT", `/api/circulo/${VINCULO}`, { como: "ana", cuerpo: SOBRE });
    expect(r.status).toBe(429);
    expect(r.json.error).toBe("Demasiadas publicaciones. Espera un momento.");
    expect(r.json.codigo).toBe("limite_tasa");
  });
});

const IGP = [
  {
    codigo: "2026-0535",
    fecha_utc: "2026-12-16T00:00:00.000Z",
    hora_utc: "1970-01-01T14:30:00.000Z",
    latitud: "-12.23",
    longitud: "-75.37",
    magnitud: "4.1",
    profundidad: 10,
    referencia: "21 km al SO de Chupaca, Chupaca - Junin",
    tipomagnitud: "",
    intensidad: "III Chupaca",
  },
];

function igpFalso(respuesta: () => Response) {
  const llamadas: string[] = [];
  const peticion = ((url: string) => {
    llamadas.push(url);
    return Promise.resolve(respuesta());
  }) as unknown as typeof fetch;
  return { peticion, llamadas };
}

describe("GET /api/sismos", () => {
  it("devuelve la forma de siempre y la cache publica de 60 s", async () => {
    const { peticion, llamadas } = igpFalso(() => Response.json(IGP));
    const m = montar({ peticion });
    const r = await pedir(m, "GET", "/api/sismos");
    expect(r.status).toBe(200);
    expect(Object.keys(r.json).sort()).toEqual(["consultadoEn", "degradado", "fuente", "sismos"]);
    expect(r.json.degradado).toBe(false);
    expect(r.json.consultadoEn).toBe(T0);
    expect((r.json.sismos as Array<{ id: string; magnitud: number }>)[0]).toMatchObject({ id: "2026-0535", magnitud: 4.1 });
    expect(r.cabeceras.get("cache-control")).toBe("public, s-maxage=60, stale-while-revalidate=300");
    expect(llamadas[0]).toBe("https://ultimosismo.igp.gob.pe/api/ultimo-sismo/ajaxb/2026");
  });

  it("no golpea al IGP en cada peticion: una consulta por minuto", async () => {
    const { peticion, llamadas } = igpFalso(() => Response.json(IGP));
    const m = montar({ peticion });
    await pedir(m, "GET", "/api/sismos");
    await pedir(m, "GET", "/api/sismos");
    expect(llamadas).toHaveLength(1);
    m.avanzar(61_000);
    await pedir(m, "GET", "/api/sismos");
    expect(llamadas).toHaveLength(2);
  });

  it("si el IGP falla responde 200 degradado, nunca un error", async () => {
    const { peticion } = igpFalso(() => new Response("caido", { status: 503 }));
    const m = montar({ peticion });
    const r = await pedir(m, "GET", "/api/sismos");
    expect(r.status).toBe(200);
    expect(r.json).toMatchObject({ sismos: [], degradado: true });

    const roto = montar({ peticion: (() => Promise.reject(new Error("dns"))) as unknown as typeof fetch });
    expect((await pedir(roto, "GET", "/api/sismos")).json.degradado).toBe(true);
  });

  it("limita por IP", async () => {
    const { peticion } = igpFalso(() => Response.json(IGP));
    const m = montar({ peticion });
    for (let i = 0; i < 120; i += 1) await pedir(m, "GET", "/api/sismos", { ip: "203.0.113.70" });
    const r = await pedir(m, "GET", "/api/sismos", { ip: "203.0.113.70" });
    expect(r.status).toBe(429);
    expect(r.json.codigo).toBe("limite_tasa");
  });
});

const ESCALAMIENTO = {
  contentHash: `0x${"ab".repeat(32)}`,
  categoria: "actividad_sospechosa",
  destino: "serenazgo",
  coordenada: { lat: -12.1219, lng: -77.0297 },
  zonaNombre: "Miraflores",
  cid: null,
};

describe("POST /api/escalamiento", () => {
  it("sin convenio devuelve el aviso simulado con folio, igual que antes", async () => {
    const m = montar();
    const r = await pedir(m, "POST", "/api/escalamiento", { cuerpo: ESCALAMIENTO });
    expect(r.status).toBe(200);
    expect(r.json).toMatchObject({ folio: "VS-20261216-ABABAB", simulado: true, aceptado: true });
    expect(r.json.mensaje).toBe("Aviso preparado para Central de serenazgo del distrito. Sin convenio municipal activo, el envio es simulado.");
    expect(r.json.aviso).toMatchObject({
      origen: "vecino-seguro",
      destino: "serenazgo",
      zona: "Miraflores",
      pruebaOnChain: ESCALAMIENTO.contentHash,
      emitidoEn: "2026-12-16T15:00:00.000Z",
    });
  });

  it("con webhook lo reenvia sin identidad y reporta si lo aceptaron", async () => {
    let enviado: { url: string; cuerpo: string } | null = null;
    const peticion = ((url: string, init: RequestInit) => {
      enviado = { url, cuerpo: String(init.body) };
      return Promise.resolve(new Response("ok", { status: 200 }));
    }) as unknown as typeof fetch;
    const m = montar({ config: { escalamientoWebhookUrl: "https://serenazgo.example/aviso" }, peticion });
    const r = await pedir(m, "POST", "/api/escalamiento", { cuerpo: ESCALAMIENTO, como: "ana" });
    expect(r.json).toMatchObject({ simulado: false, aceptado: true, mensaje: "Aviso entregado a Central de serenazgo del distrito." });
    expect(enviado).not.toBeNull();
    expect(enviado!.url).toBe("https://serenazgo.example/aviso");
    expect(enviado!.cuerpo).not.toMatch(/ana|0x[0-9a-f]{40}(?![0-9a-f])/);

    const caido = montar({
      config: { escalamientoWebhookUrl: "https://serenazgo.example/aviso" },
      peticion: (() => Promise.reject(new Error("timeout"))) as unknown as typeof fetch,
    });
    const rc = await pedir(caido, "POST", "/api/escalamiento", { cuerpo: ESCALAMIENTO });
    expect(rc.json).toMatchObject({ simulado: false, aceptado: false });
  });

  it("valida igual que antes: 400 Cuerpo invalido y 422 por campos faltantes", async () => {
    const m = montar();
    const roto = await pedir(m, "POST", "/api/escalamiento", { crudo: "no" });
    expect(roto.status).toBe(400);
    expect(roto.json).toMatchObject({ error: "Cuerpo invalido", codigo: "entrada_invalida", ok: false });

    for (const malo of [{ ...ESCALAMIENTO, contentHash: "0x1234" }, { ...ESCALAMIENTO, destino: "bomberos" }, { ...ESCALAMIENTO, coordenada: { lat: "x", lng: 1 } }]) {
      const r = await pedir(m, "POST", "/api/escalamiento", { cuerpo: malo });
      expect(r.status).toBe(422);
      expect(r.json.error).toBe("Faltan campos o el hash del reporte no es valido");
    }
  });

  it("limita a 10 por minuto y por IP", async () => {
    const m = montar();
    for (let i = 0; i < 10; i += 1) {
      expect((await pedir(m, "POST", "/api/escalamiento", { cuerpo: ESCALAMIENTO, ip: "203.0.113.90" })).status).toBe(200);
    }
    const r = await pedir(m, "POST", "/api/escalamiento", { cuerpo: ESCALAMIENTO, ip: "203.0.113.90" });
    expect(r.status).toBe(429);
    expect(r.json.codigo).toBe("limite_tasa");
  });
});
