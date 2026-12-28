import { describe, expect, it } from "vitest";
import { LIMITES_TASA } from "./config";
import { montar, pedir, T0 } from "./pruebas/ayudas";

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
    expect(r.cabeceras.get("cache-control")).toBe("no-store");

    const roto = montar({ peticion: (() => Promise.reject(new Error("dns"))) as unknown as typeof fetch });
    expect((await pedir(roto, "GET", "/api/sismos")).json.degradado).toBe(true);
  });

  it("limita por IP", async () => {
    const { peticion } = igpFalso(() => Response.json(IGP));
    const m = montar({ peticion });
    for (let i = 0; i < LIMITES_TASA.lectura.ip; i += 1) await pedir(m, "GET", "/api/sismos", { ip: "203.0.113.70" });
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

describe("POST /api/escalamiento apagado (ADR-116)", () => {
  it("responde 410 antes de leer el cuerpo y no toca el webhook, aunque esté configurado", async () => {
    const llamadas: string[] = [];
    const peticion = ((url: string) => {
      llamadas.push(url);
      return Promise.resolve(new Response("ok"));
    }) as unknown as typeof fetch;
    const m = montar({ config: { escalamientoWebhookUrl: "https://serenazgo.example/aviso" }, peticion });
    for (const cuerpo of [ESCALAMIENTO, undefined]) {
      const r = await pedir(m, "POST", "/api/escalamiento", cuerpo ? { cuerpo } : { crudo: "no" });
      expect(r.status).toBe(410);
      expect(r.json.error).toMatch(/llama al 105, 116 o 106/);
    }
    expect(llamadas).toEqual([]);
  });
});

describe("POST /api/escalamiento (contrato, con el interruptor encendido)", () => {
  it("sin convenio devuelve el aviso simulado con folio, igual que antes", async () => {
    const m = montar({ avisoAAutoridadActivo: true });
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
    const m = montar({ avisoAAutoridadActivo: true, config: { escalamientoWebhookUrl: "https://serenazgo.example/aviso" }, peticion });
    const r = await pedir(m, "POST", "/api/escalamiento", { cuerpo: ESCALAMIENTO, como: "ana" });
    expect(r.json).toMatchObject({ simulado: false, aceptado: true, mensaje: "Aviso entregado a Central de serenazgo del distrito." });
    expect(enviado).not.toBeNull();
    expect(enviado!.url).toBe("https://serenazgo.example/aviso");
    expect(enviado!.cuerpo).not.toMatch(/ana|0x[0-9a-f]{40}(?![0-9a-f])/);

    const caido = montar({
      avisoAAutoridadActivo: true,
      config: { escalamientoWebhookUrl: "https://serenazgo.example/aviso" },
      peticion: (() => Promise.reject(new Error("timeout"))) as unknown as typeof fetch,
    });
    const rc = await pedir(caido, "POST", "/api/escalamiento", { cuerpo: ESCALAMIENTO });
    expect(rc.json).toMatchObject({ simulado: false, aceptado: false });
  });

  it("valida igual que antes: 400 Cuerpo inválido y 422 por campos faltantes", async () => {
    const m = montar({ avisoAAutoridadActivo: true });
    const roto = await pedir(m, "POST", "/api/escalamiento", { crudo: "no" });
    expect(roto.status).toBe(400);
    expect(roto.json).toMatchObject({ error: "Cuerpo inválido", codigo: "entrada_invalida", ok: false });

    for (const malo of [{ ...ESCALAMIENTO, contentHash: "0x1234" }, { ...ESCALAMIENTO, destino: "bomberos" }, { ...ESCALAMIENTO, coordenada: { lat: "x", lng: 1 } }]) {
      const r = await pedir(m, "POST", "/api/escalamiento", { cuerpo: malo });
      expect(r.status).toBe(422);
      expect(r.json.error).toBe("Faltan campos o el hash del reporte no es válido");
    }
  });

  it("limita a 10 por minuto y por IP", async () => {
    const m = montar({ avisoAAutoridadActivo: true });
    for (let i = 0; i < 10; i += 1) {
      expect((await pedir(m, "POST", "/api/escalamiento", { cuerpo: ESCALAMIENTO, ip: "203.0.113.90" })).status).toBe(200);
    }
    const r = await pedir(m, "POST", "/api/escalamiento", { cuerpo: ESCALAMIENTO, ip: "203.0.113.90" });
    expect(r.status).toBe(429);
    expect(r.json.codigo).toBe("limite_tasa");
  });
});
