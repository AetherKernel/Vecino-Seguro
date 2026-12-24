import { describe, expect, it } from "vitest";
import { cabecerasParaBackend } from "../../src/lib/ip-cliente";
import { cargarConfig, LIMITES_TASA } from "./config";
import { crearComprobadorDeProxy } from "./http/proxy";
import { montar, pedir, type Montaje } from "./pruebas/ayudas";

const PROXY = "p".repeat(20) + "0123456789abcdefghij";
const TOPE = LIMITES_TASA.lectura.ip;
const CON_SECRETO = { config: { proxySecret: PROXY } };

const leer = async (m: Montaje, cabeceras: Record<string, string>) =>
  (await pedir(m, "GET", "/api/reportes", { cabeceras })).status;

/** Gasta el cupo de lectura completo con las cabeceras que diga `de`. */
const gastar = async (m: Montaje, de: (i: number) => Record<string, string>) => {
  for (let i = 0; i < TOPE; i += 1) expect(await leer(m, de(i))).toBe(200);
};

describe("IP real detrás de Cloudflare (ADR-132)", () => {
  it("con el secreto correcto cada vecino tiene su cupo, aunque llegue por el mismo nodo", async () => {
    const m = montar(CON_SECRETO);
    const desde = (ip: string) => ({ "x-vecino-proxy": PROXY, "x-vecino-ip": ip, "x-forwarded-for": "172.70.10.20" });
    await gastar(m, () => desde("200.48.225.130"));
    expect(await leer(m, desde("200.48.225.130"))).toBe(429);
    expect(await leer(m, desde("190.40.1.7"))).toBe(200);
  });

  it("sin el secreto correcto no se cree en ninguna IP: cambiarla no da cupos nuevos", async () => {
    const m = montar(CON_SECRETO);
    const ip = (i: number) => `203.0.113.${i.toString()}`;
    const intentos = [
      (i: number) => ({ "x-vecino-ip": ip(i) }),
      (i: number) => ({ "x-vecino-ip": ip(i), "x-vecino-proxy": `${PROXY}x` }),
      (i: number) => ({ "x-vecino-ip": ip(i), "x-vecino-proxy": PROXY.slice(0, -1) }),
      (i: number) => ({ "x-forwarded-for": ip(i), "cf-connecting-ip": ip(i), "x-vecino-proxy": "" }),
    ];
    await gastar(m, (i) => (intentos[i % intentos.length] ?? intentos[0]!)(i));
    for (const intento of intentos) expect(await leer(m, intento(250))).toBe(429);
    // Y no le gastan el cupo a quien entra por la app.
    expect(await leer(m, { "x-vecino-proxy": PROXY, "x-vecino-ip": ip(1) })).toBe(200);
  });

  it("sin configurar el secreto, todo sigue como antes: manda x-forwarded-for", async () => {
    const m = montar();
    await gastar(m, (i) => ({ "x-forwarded-for": "203.0.113.9", "x-vecino-ip": `198.51.100.${i.toString()}`, "x-vecino-proxy": PROXY }));
    expect(await leer(m, { "x-forwarded-for": "203.0.113.9" })).toBe(429);
    expect(await leer(m, { "x-forwarded-for": "203.0.113.10" })).toBe(200);
    expect(m.logs.some((l) => l.evento === "proxy_no_verificado")).toBe(false);
  });

  it("lo que arma Vercel es justo lo que el backend acepta", async () => {
    const m = montar(CON_SECRETO);
    const desde = (ip: string) => {
      const salida: Record<string, string> = {};
      cabecerasParaBackend(
        new Headers({
          host: "www.vecinoseguro.tech",
          "x-forwarded-for": "172.70.10.20",
          "cf-connecting-ip": ip,
          "x-vecino-ip": "9.9.9.9",
        }),
        { PROXY_SECRET: PROXY, VERCEL: "1" },
      )?.forEach((valor, nombre) => (salida[nombre] = valor));
      return salida;
    };
    await gastar(m, () => desde("200.48.225.130"));
    expect(await leer(m, desde("200.48.225.130"))).toBe(429);
    expect(await leer(m, desde("::ffff:200.48.225.130"))).toBe(429);
    expect(await leer(m, desde("190.40.1.7"))).toBe(200);

    // IPv6: cambiar de direccion dentro del mismo /64 no da otro cupo; otro /64, si.
    await gastar(m, (i) => desde(`2800:200:e840:1234::${(i + 1).toString(16)}`));
    expect(await leer(m, desde("2800:200:e840:1234:ffff::1"))).toBe(429);
    expect(await leer(m, desde("2800:200:e840:1235::1"))).toBe(200);
  });

  it("avisa una sola vez de una llamada sin comprobar, sin IP ni secreto en el log", async () => {
    const m = montar(CON_SECRETO);
    for (let i = 0; i < 3; i += 1) await leer(m, { "x-vecino-ip": "203.0.113.5", "x-vecino-proxy": "adivino" });
    expect(m.logs.filter((l) => l.evento === "proxy_no_verificado")).toHaveLength(1);
    expect(JSON.stringify(m.logs)).not.toMatch(/203\.0\.113\.5|adivino|pppp/);
  });

  it("el comprobador distingue por contenido, con cualquier largo", () => {
    const vale = crearComprobadorDeProxy(PROXY);
    expect(vale(PROXY)).toBe(true);
    for (const otro of [undefined, "", "p", PROXY.toUpperCase(), `${PROXY} `, PROXY.repeat(50)]) expect(vale(otro)).toBe(false);
  });

  it("no arranca con un secreto corto; vacío es como no tenerlo", () => {
    const base = { AUTH_SECRET: "a".repeat(40) };
    expect(cargarConfig(base).proxySecret).toBeNull();
    expect(cargarConfig({ ...base, PROXY_SECRET: "  " }).proxySecret).toBeNull();
    expect(cargarConfig({ ...base, PROXY_SECRET: `${PROXY}\n` }).proxySecret).toBe(PROXY);
    expect(() => cargarConfig({ ...base, PROXY_SECRET: "corto" })).toThrow(/PROXY_SECRET/);
    expect(() => cargarConfig({ ...base, PROXY_SECRET: "corto" })).not.toThrow(/corto/);
  });
});
