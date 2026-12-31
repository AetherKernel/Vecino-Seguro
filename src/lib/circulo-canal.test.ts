import { createHmac } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CIRCULO_API } from "./api/contrato";
import { aplicarLectura, type ContactoCirculo } from "./circulo";
import { tokenDeEscritura } from "./circulo-cifrado";
import { TEXTO_CODIGO_NO_CREADO } from "./circulo-compartir";
import { leerSobre, publicarSobre, registrarInvitacion, revocarSobre } from "./circulo-transporte";
import type { PosicionCompartida } from "./circulo-vinculos";

const AHORA = 1_754_500_000_000;
const CLAVE = "MTIzNDU2Nzg5MDEyMzQ1Ng"; // base64url de "1234567890123456"
const TOKEN = createHmac("sha256", Buffer.from("1234567890123456"))
  .update("vecino-seguro:circulo:escritura:v1")
  .digest("base64url");

afterEach(() => vi.unstubAllGlobals());

function conRespuesta(cuerpo: unknown, status = 200) {
  const fetchFn = vi.fn<typeof fetch>(async () => new Response(JSON.stringify(cuerpo), { status }));
  vi.stubGlobal("fetch", fetchFn);
  return () => {
    const [url, init] = fetchFn.mock.calls[0] ?? [];
    return { url: String(url), init: (init ?? {}) as RequestInit };
  };
}

describe("token de escritura (ADR-107)", () => {
  it("es el HMAC-SHA256 de la clave del vinculo en base64url", async () => {
    expect(await tokenDeEscritura(CLAVE)).toBe(TOKEN);
  });

  it("cambia con la clave y no la contiene", async () => {
    const otro = await tokenDeEscritura("NjU0MzIxMDk4NzY1NDMyMQ");
    expect(otro).not.toBe(TOKEN);
    expect(TOKEN).not.toContain(CLAVE);
  });

  it("rechaza una clave que no es del circulo", async () => {
    await expect(tokenDeEscritura("corta")).rejects.toThrow();
  });
});

describe("canal del circulo", () => {
  const sobre = { iv: "aXY", datos: "ZGF0b3M" };

  it("quien comparte manda la cabecera de escritura al publicar", async () => {
    const llamada = conRespuesta({ ok: true });
    expect(await publicarSobre("v1", CLAVE, sobre, 300)).toBe("ok");
    const { url, init } = llamada();
    expect(url).toBe("/api/circulo/v1");
    expect(init.method).toBe("PUT");
    expect(new Headers(init.headers).get(CIRCULO_API.cabeceraEscritura)).toBe(TOKEN);
    expect(String(init.body)).not.toContain(CLAVE);
  });

  it("y al revocar", async () => {
    const llamada = conRespuesta({ ok: true });
    expect(await revocarSobre("v1", CLAVE)).toBe("ok");
    expect(llamada().init.method).toBe("DELETE");
    expect(new Headers(llamada().init.headers).get(CIRCULO_API.cabeceraEscritura)).toBe(TOKEN);
  });

  it("quien observa registra la invitacion sin cabecera de escritura", async () => {
    const llamada = conRespuesta({ ok: true });
    expect(await registrarInvitacion("v1", AHORA)).toBe("ok");
    const { url, init } = llamada();
    expect(url).toBe("/api/circulo/v1/invitacion");
    expect(init.method).toBe("POST");
    expect(JSON.parse(String(init.body))).toEqual({ expiraEn: AHORA });
    expect(new Headers(init.headers).has(CIRCULO_API.cabeceraEscritura)).toBe(false);
  });

  it("sin backend (404) dice no disponible; otro error es un fallo", async () => {
    conRespuesta({}, 404);
    expect(await registrarInvitacion("v1", AHORA)).toBe("no_disponible");
    conRespuesta({}, 401);
    expect(await publicarSobre("v1", CLAVE, sobre, 300)).toBe("fallo");
  });

  it("al crear un código distingue que el servidor lo rechazó de que no hubo respuesta", async () => {
    for (const status of [400, 429, 500, 503]) {
      conRespuesta({ ok: false }, status);
      expect(await registrarInvitacion("v1", AHORA), String(status)).toBe("fallo");
    }
    // Reintentar no sirve: hay que volver a entrar (V2-168).
    conRespuesta({ ok: false, codigo: "no_autenticado" }, 401);
    expect(await registrarInvitacion("v1", AHORA)).toBe("sin_sesion");
    expect(TEXTO_CODIGO_NO_CREADO.sin_sesion).not.toMatch(/intenta de nuevo/);
    vi.stubGlobal("fetch", async () => Promise.reject(new TypeError("sin red")));
    expect(await registrarInvitacion("v1", AHORA)).toBe("sin_red");
    expect(TEXTO_CODIGO_NO_CREADO.sin_red).toContain("Revisa tu conexión");
    expect(TEXTO_CODIGO_NO_CREADO.fallo).toContain("No es tu conexión");
  });

  it("distingue «no hay backend» de «el servidor no conoce ese vínculo»", async () => {
    const error = { ok: false, codigo: "no_encontrado", mensaje: "x", proximoPermitidoEn: null };
    conRespuesta(error, 404);
    expect(await publicarSobre("v1", CLAVE, sobre, 300)).toBe("sin_vinculo");
    conRespuesta(error, 404);
    expect(await revocarSobre("v1", CLAVE)).toBe("sin_vinculo");
    for (const cuerpo of [null, "<html>404</html>"]) {
      vi.stubGlobal("fetch", async () => new Response(cuerpo, { status: 404 }));
      expect(await publicarSobre("v1", CLAVE, sobre, 300)).toBe("no_disponible");
    }
  });

  it.each([
    ["invitacion_vencida", 410],
    ["token_invalido", 403],
    ["revocado", 403],
  ] as const)("reconoce el vínculo que ya no sirve: %s (ADR-162)", async (motivo, status) => {
    conRespuesta({ ok: false, codigo: "prohibido", mensaje: "x", proximoPermitidoEn: null, motivo }, status);
    expect(await publicarSobre("v1", CLAVE, sobre, 300)).toBe(motivo);
  });

  it.each([
    ["un 403 sin motivo, de un servidor anterior o de un intermediario", { codigo: "prohibido" }, 403],
    ["un 410 que no es del canal", {}, 410],
    ["la sesión vencida", { codigo: "no_autenticado" }, 401],
    ["demasiadas escrituras", { codigo: "limite_tasa" }, 429],
    ["el servidor ocupado", { codigo: "servicio_ocupado" }, 503],
    ["un motivo en un error que se puede reintentar", { motivo: "revocado" }, 500],
  ])("se sigue reintentando con %s", async (_caso, cuerpo, status) => {
    conRespuesta(cuerpo, status);
    expect(await publicarSobre("v1", CLAVE, sobre, 300)).toBe("fallo");
  });

  it("lee el sobre y si el vinculo fue revocado", async () => {
    conRespuesta({ ok: true, sobre: null, revocado: true, efimero: false });
    expect(await leerSobre("v1")).toEqual({ sobre: null, revocado: true });
  });
});

describe("lo que ve quien observa", () => {
  const contacto: ContactoCirculo = {
    id: "v-1",
    nombre: "Rosa",
    telefono: "",
    relacion: "Madre",
    alias: "vecina-1",
    compartiendo: true,
    coordenada: { lat: -12, lng: -77 },
    actualizadoEn: AHORA - 1000,
    radioAvisoM: 500,
    origen: "vinculo",
  };
  const posicion: PosicionCompartida = {
    coordenada: { lat: -12.1, lng: -77.1 },
    precisionM: 10,
    timestamp: AHORA,
    alias: "vecina-1",
    expiraEn: null,
  };

  it("con revocado: true queda como 'dejo de compartir', sin posicion", () => {
    expect(aplicarLectura(contacto, { revocado: true, posicion: null }, AHORA)).toEqual({
      compartiendo: false,
      coordenada: null,
      dejoDeCompartir: true,
    });
  });

  it("la revocacion manda aunque llegue un sobre", () => {
    const cambio = aplicarLectura(contacto, { revocado: true, posicion }, AHORA);
    expect(cambio?.dejoDeCompartir).toBe(true);
    expect(cambio?.coordenada).toBeNull();
  });

  it("sin sobre ni revocacion no cambia nada: sera 'sin senal' por antiguedad", () => {
    expect(aplicarLectura(contacto, { revocado: false, posicion: null }, AHORA)).toBeNull();
  });

  it("aplica una posicion nueva y descarta las viejas o vencidas", () => {
    expect(aplicarLectura(contacto, { revocado: false, posicion }, AHORA)?.coordenada).toEqual(
      posicion.coordenada,
    );
    const conPlazo = { ...posicion, expiraEn: AHORA + 1 };
    expect(
      aplicarLectura(contacto, { revocado: false, posicion: conPlazo }, AHORA)?.comparteHasta,
    ).toBe(AHORA + 1);
    const vieja = { ...posicion, timestamp: AHORA - 5000 };
    expect(aplicarLectura(contacto, { revocado: false, posicion: vieja }, AHORA)).toBeNull();
    // Sin saber la hora no se sabe si el plazo sigue.
    expect(aplicarLectura(contacto, { revocado: false, posicion }, null)).toBeNull();
  });

  it("de una posicion con el plazo vencido guarda cuando termino, no el punto", () => {
    const vencida = { ...posicion, expiraEn: AHORA - 1 };
    const cambio = aplicarLectura(contacto, { revocado: false, posicion: vencida }, AHORA);
    expect(cambio).toMatchObject({ coordenada: null, precisionM: null, comparteHasta: AHORA - 1 });
  });

  it("una hora guardada que todavia no llega no tapa las posiciones nuevas", () => {
    const adelantado = { ...contacto, actualizadoEn: AHORA + 20 * 60_000 };
    expect(aplicarLectura(adelantado, { revocado: false, posicion }, AHORA)?.actualizadoEn).toBe(AHORA);
  });
});
