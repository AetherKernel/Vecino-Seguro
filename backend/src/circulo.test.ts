import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { CIRCULO_API } from "../../src/lib/api/contrato";
import { montar, pedir, T0, type Montaje } from "./pruebas/ayudas";

const VINCULO = "vinculo-inadivinable-0123456789";
const RUTA = `/api/circulo/${VINCULO}`;
const SOBRE = { iv: "AAAAAAAAAAAAAAAA", datos: "c29icmUtY2lmcmFkbw", ttlSegundos: 300 };

const tokenDe = (relleno: number) => Buffer.alloc(32, relleno).toString("base64url");
const TOKEN = tokenDe(7);
const OTRO_TOKEN = tokenDe(9);
const conToken = (token: string) => ({ [CIRCULO_API.cabeceraEscritura]: token });

/** Quien observa (beto) registra la invitacion. */
const invitar = (m: Montaje, expiraEn = T0 + CIRCULO_API.invitacionTtlMaxMs) =>
  pedir(m, "POST", `${RUTA}/invitacion`, { como: "beto", cuerpo: { expiraEn } });
/** Quien comparte (ana) escribe y revoca con su token. */
const escribir = (m: Montaje, token = TOKEN, cuerpo: unknown = SOBRE) =>
  pedir(m, "PUT", RUTA, { como: "ana", cabeceras: conToken(token), cuerpo });
const revocar = (m: Montaje, token = TOKEN) =>
  pedir(m, "DELETE", RUTA, { como: "ana", cabeceras: conToken(token) });
const leer = (m: Montaje) => pedir(m, "GET", RUTA, { como: "beto" });

describe("circulo: sesion y entrada", () => {
  it("exige sesion en los cuatro metodos", async () => {
    const m = montar();
    for (const [metodo, ruta] of [
      ["POST", `${RUTA}/invitacion`],
      ["PUT", RUTA],
      ["GET", RUTA],
      ["DELETE", RUTA],
    ] as const) {
      const r = await pedir(m, metodo, ruta, { cabeceras: conToken(TOKEN) });
      expect(r.status, metodo).toBe(401);
      expect(r.json).toMatchObject({ ok: false, codigo: "no_autenticado", mensaje: "El círculo pide una cuenta." });
    }
  });

  it("rechaza un vinculo invalido", async () => {
    const m = montar();
    const r = await pedir(m, "GET", "/api/circulo/corto", { como: "ana" });
    expect(r.status).toBe(400);
    expect(r.json.codigo).toBe("entrada_invalida");
  });
});

describe("POST /api/circulo/:vinculoId/invitacion", () => {
  it("registra hasta 24 h; repetirla no cambia el plazo", async () => {
    const m = montar();
    const r = await invitar(m);
    expect(r.status).toBe(201);
    expect(r.json).toEqual({ ok: true });
    expect((await invitar(m, T0 + 1000)).status).toBe(200);
    expect(m.repo.buzones.get(VINCULO)?.invitacionExpiraEn).toBe(T0 + CIRCULO_API.invitacionTtlMaxMs);
  });

  it.each([
    ["mas de 24 h", { expiraEn: T0 + CIRCULO_API.invitacionTtlMaxMs + 1 }],
    ["un plazo pasado", { expiraEn: T0 }],
    ["un texto", { expiraEn: "manana" }],
    ["un decimal", { expiraEn: T0 + 1.5 }],
    ["nada", {}],
    ["un campo extra", { expiraEn: T0 + 1000, otro: 1 }],
  ])("rechaza %s con 400", async (_caso, cuerpo) => {
    const m = montar();
    const r = await pedir(m, "POST", `${RUTA}/invitacion`, { como: "beto", cuerpo });
    expect(r.status).toBe(400);
    expect(r.json.codigo).toBe("entrada_invalida");
    expect(m.repo.buzones.size).toBe(0);
  });
});

describe("PUT /api/circulo/:vinculoId", () => {
  it("escribe tras la invitacion y al repositorio solo llega el hash del token", async () => {
    const m = montar();
    await invitar(m);
    const r = await escribir(m);
    expect(r.status).toBe(200);
    expect(r.json).toEqual({ ok: true, efimero: false });

    const guardado = m.repo.buzones.get(VINCULO);
    expect(guardado?.tokenHash).toBe(createHash("sha256").update(Buffer.alloc(32, 7)).digest("hex"));
    expect(JSON.stringify([...m.repo.buzones])).not.toContain(TOKEN);
    expect(JSON.stringify(m.logs)).not.toContain(TOKEN);
    expect(JSON.stringify(m.logs)).not.toContain(VINCULO);
  });

  it("sin invitacion 404, invitacion vencida 410, token ajeno 403", async () => {
    const sin = montar();
    const r404 = await escribir(sin);
    expect(r404.status).toBe(404);
    expect(r404.json.codigo).toBe("no_encontrado");

    const vencida = montar();
    await invitar(vencida, T0 + 1000);
    vencida.avanzar(1000);
    const r410 = await escribir(vencida);
    expect(r410.status).toBe(410);
    expect(r410.json.codigo).toBe("prohibido");
    expect(r410.json.motivo).toBe("invitacion_vencida");
    expect(r404.json).not.toHaveProperty("motivo");

    const ajeno = montar();
    await invitar(ajeno);
    await escribir(ajeno);
    const r403 = await escribir(ajeno, OTRO_TOKEN);
    expect(r403.status).toBe(403);
    expect(r403.json.codigo).toBe("prohibido");
    expect(r403.json.motivo).toBe("token_invalido");

    // Los dos 403 tienen el mismo codigo: el motivo es lo que los distingue (ADR-162).
    expect((await revocar(ajeno)).status).toBe(200);
    const cortado = await escribir(ajeno);
    expect(cortado.status).toBe(403);
    expect(cortado.json.motivo).toBe("revocado");
  });

  it("una vez reclamado sigue escribiendo aunque la invitacion haya vencido", async () => {
    const m = montar();
    await invitar(m, T0 + 1000);
    await escribir(m);
    m.avanzar(60_000);
    expect((await escribir(m)).status).toBe(200);
  });

  it.each([
    ["sin cabecera", ""],
    ["de 16 bytes", Buffer.alloc(16, 1).toString("base64url")],
    ["de 33 bytes", Buffer.alloc(33, 1).toString("base64url")],
    ["que no es base64url", "!".repeat(43)],
  ])("rechaza un token %s con 400", async (_caso, token) => {
    const m = montar();
    await invitar(m);
    const r = await pedir(m, "PUT", RUTA, {
      como: "ana",
      cuerpo: SOBRE,
      cabeceras: token ? conToken(token) : {},
    });
    expect(r.status).toBe(400);
    expect(r.json.codigo).toBe("entrada_invalida");
    expect(m.repo.buzones.get(VINCULO)?.sobre).toBeNull();
  });

  it("rechaza sobres malformados (400), ilegibles (400) y enormes (413)", async () => {
    const m = montar();
    await invitar(m);
    expect((await escribir(m, TOKEN, { iv: "no valido!", datos: "abc" })).status).toBe(400);
    const ilegible = await pedir(m, "PUT", RUTA, { como: "ana", cabeceras: conToken(TOKEN), crudo: "{" });
    expect(ilegible.status).toBe(400);
    const grande = await escribir(m, TOKEN, { ...SOBRE, datos: "A".repeat(CIRCULO_API.maxBytesSobre) });
    expect(grande.status).toBe(413);
    expect(m.repo.buzones.get(VINCULO)?.sobre).toBeNull();
  });

  it("limita las escrituras a 30 por minuto y sesion", async () => {
    const m = montar();
    await invitar(m);
    for (let i = 0; i < 30; i += 1) expect((await escribir(m)).status).toBe(200);
    const r = await escribir(m);
    expect(r.status).toBe(429);
    expect(r.json).toMatchObject({ codigo: "limite_tasa", mensaje: "Demasiadas publicaciones. Espera un momento." });
  });
});

describe("GET /api/circulo/:vinculoId", () => {
  it("devuelve {ok, sobre, revocado, efimero} sin cache", async () => {
    const m = montar();
    expect((await leer(m)).json).toEqual({ ok: true, sobre: null, revocado: false, efimero: false });

    await invitar(m);
    await escribir(m);
    const r = await leer(m);
    expect(r.json).toEqual({ ok: true, sobre: { iv: SOBRE.iv, datos: SOBRE.datos }, revocado: false, efimero: false });
    expect(r.cabeceras.get("cache-control")).toBe("no-store");
  });

  it("el sobre caduca y el TTL se acota entre 60 y 900 s", async () => {
    const m = montar();
    await invitar(m);
    await escribir(m);
    m.avanzar(299_000);
    expect((await leer(m)).json.sobre).not.toBeNull();
    m.avanzar(2_000);
    expect((await leer(m)).json.sobre).toBeNull();

    await escribir(m, TOKEN, { ...SOBRE, ttlSegundos: 5 });
    expect(m.repo.buzones.get(VINCULO)?.sobre?.expiraEn).toBe(T0 + 301_000 + 60_000);
    await escribir(m, TOKEN, { ...SOBRE, ttlSegundos: 99_999 });
    expect(m.repo.buzones.get(VINCULO)?.sobre?.expiraEn).toBe(T0 + 301_000 + 900_000);
  });

  it("limita las lecturas por sesion", async () => {
    const m = montar();
    for (let i = 0; i < 60; i += 1) await leer(m);
    expect((await leer(m)).status).toBe(429);
  });
});

describe("DELETE /api/circulo/:vinculoId", () => {
  it("revoca: borra el sobre, la marca persiste y el vinculo no se reabre", async () => {
    const m = montar();
    await invitar(m);
    await escribir(m);
    const r = await revocar(m);
    expect(r.status).toBe(200);
    expect(r.json).toEqual({ ok: true });

    m.avanzar(60 * 60_000); // mucho despues de que el sobre habria caducado
    expect((await leer(m)).json).toEqual({ ok: true, sobre: null, revocado: true, efimero: false });

    const reabrir = await escribir(m);
    expect(reabrir.status).toBe(403);
    expect(reabrir.json.codigo).toBe("prohibido");
  });

  it("con otro token no revoca (403); sin reclamo responde 404; sin token, 400", async () => {
    const m = montar();
    expect((await revocar(m)).status).toBe(404);
    await invitar(m);
    expect((await revocar(m)).status).toBe(404);
    await escribir(m);

    const ajeno = await revocar(m, OTRO_TOKEN);
    expect(ajeno.status).toBe(403);
    expect((await leer(m)).json).toMatchObject({ revocado: false });

    expect((await pedir(m, "DELETE", RUTA, { como: "ana" })).status).toBe(400);
  });
});
