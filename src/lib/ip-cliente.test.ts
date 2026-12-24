import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import configNext from "../../next.config";
import { config, middleware } from "../middleware";
import { esSecretoDeProxy } from "./api/contrato";
import {
  RANGOS_CLOUDFLARE,
  agruparIp,
  bytesDeIp,
  cabecerasParaBackend,
  dominiosCloudflare,
  esIpDeCloudflare,
  ipDeCliente,
} from "./ip-cliente";

const SECRETO = "s".repeat(40);
const EN_VERCEL = { PROXY_SECRET: SECRETO, VERCEL: "1" };
const CLOUDFLARE = "172.70.10.20";
const VECINO = "200.48.225.130";

const cabeceras = (valores: Record<string, string>) =>
  new Headers({ host: "www.vecinoseguro.tech", ...valores });

describe("leer una IP", () => {
  it("entiende IPv4, IPv6 abreviada e IPv4 dentro de IPv6", () => {
    expect(bytesDeIp("1.2.3.4")).toEqual([1, 2, 3, 4]);
    expect(bytesDeIp("::")).toEqual(Array(16).fill(0));
    expect(bytesDeIp("2606:4700::1111")).toEqual([0x26, 6, 0x47, 0, ...Array<number>(10).fill(0), 0x11, 0x11]);
    expect(bytesDeIp("::ffff:1.2.3.4")).toEqual([1, 2, 3, 4]);
    expect(bytesDeIp("1:2:3:4:5:6:7:8")).toHaveLength(16);
  });

  it("rechaza lo que no es una IP", () => {
    for (const texto of [
      "", "unknown", "1.2.3", "1.2.3.256", "01.2.3.4", "1.2.3.4.5", "1.2.3.4, 5.6.7.8", "1.2.3.4:80",
      "1:2:3:4:5:6:7", "1:2:3:4:5:6:7:8:9", "1::2::3", "1:2:3:4:5:6:7::8", ":::", "g::1", "12345::", "::1.2.3.999",
      "a".repeat(5000),
    ]) {
      expect(bytesDeIp(texto), texto.slice(0, 30)).toBeNull();
    }
  });
});

describe("rangos de Cloudflare", () => {
  it("son 15 de IPv4 y 7 de IPv6, todos bien escritos", () => {
    expect(RANGOS_CLOUDFLARE).toHaveLength(22);
    expect(RANGOS_CLOUDFLARE.filter((r) => r.includes(":"))).toHaveLength(7);
    // La primera direccion de cada rango tiene que caer dentro.
    for (const rango of RANGOS_CLOUDFLARE) expect(esIpDeCloudflare(rango.split("/")[0] ?? ""), rango).toBe(true);
  });

  it("respeta los bordes de los rangos", () => {
    for (const dentro of ["104.16.0.0", "104.27.255.255", "172.71.255.255", "131.0.75.255", "2a06:98c7:ffff::1", "::ffff:104.16.0.1"]) {
      expect(esIpDeCloudflare(dentro), dentro).toBe(true);
    }
    for (const fuera of ["104.15.255.255", "104.28.0.0", "172.72.0.0", "131.0.76.0", "2a06:98c8::1", VECINO, "::1", "nada"]) {
      expect(esIpDeCloudflare(fuera), fuera).toBe(false);
    }
  });
});

describe("la IP de quien llama", () => {
  it("detrás de Cloudflare es la que anuncia Cloudflare", () => {
    expect(ipDeCliente(cabeceras({ "x-forwarded-for": CLOUDFLARE, "cf-connecting-ip": VECINO }))).toBe(VECINO);
  });

  it("quien no llega por Cloudflare no puede inventarla con CF-Connecting-IP", () => {
    expect(ipDeCliente(cabeceras({ "x-forwarded-for": VECINO, "cf-connecting-ip": "1.1.1.1" }))).toBe(VECINO);
  });

  it("otra cuenta de Cloudflare que apunte a nuestra dirección de Vercel tampoco puede", () => {
    for (const host of ["vecino-seguro.vercel.app", "ensayo.vecinoseguro.tech", "www.vecinoseguro.tech.ajeno.test", ""]) {
      const entrada = cabeceras({ host, "x-forwarded-for": CLOUDFLARE, "cf-connecting-ip": VECINO });
      expect(ipDeCliente(entrada), host).toBe(CLOUDFLARE);
    }
    const conPuerto = cabeceras({ host: "WWW.vecinoseguro.tech:443", "x-forwarded-for": CLOUDFLARE, "cf-connecting-ip": VECINO });
    expect(ipDeCliente(conPuerto)).toBe(VECINO);
  });

  it("los dominios se pueden cambiar, por ejemplo para Ensayo", () => {
    expect(dominiosCloudflare(undefined)).toEqual(["www.vecinoseguro.tech"]);
    expect(dominiosCloudflare(" , ")).toEqual(["www.vecinoseguro.tech"]);
    expect(dominiosCloudflare("Ensayo.vecinoseguro.tech, a.test")).toEqual(["ensayo.vecinoseguro.tech", "a.test"]);
    const entrada = cabeceras({ host: "ensayo.vecinoseguro.tech", "x-forwarded-for": CLOUDFLARE, "cf-connecting-ip": VECINO });
    const env = { ...EN_VERCEL, DOMINIO_CLOUDFLARE: "ensayo.vecinoseguro.tech" };
    expect(cabecerasParaBackend(entrada, env)?.get("x-vecino-ip")).toBe(VECINO);
    expect(cabecerasParaBackend(entrada, EN_VERCEL)?.get("x-vecino-ip")).toBe(CLOUDFLARE);
  });

  it("si Cloudflare no la manda bien, queda la conectada; sin ninguna, null", () => {
    expect(ipDeCliente(cabeceras({ "x-forwarded-for": CLOUDFLARE }))).toBe(CLOUDFLARE);
    expect(ipDeCliente(cabeceras({ "x-forwarded-for": CLOUDFLARE, "cf-connecting-ip": "hola" }))).toBe(CLOUDFLARE);
    expect(ipDeCliente(cabeceras({ "cf-connecting-ip": VECINO }))).toBeNull();
  });
});

describe("la unidad que gasta un cupo", () => {
  it("IPv6 cuenta por red /64, escrita siempre igual", () => {
    const red = "2800:200:e840:1234::/64";
    for (const ip of ["2800:200:e840:1234::1", "2800:0200:E840:1234:ffff:ffff:ffff:ffff", "2800:200:e840:1234:a:b:c:d"]) {
      expect(agruparIp(ip), ip).toBe(red);
    }
    expect(agruparIp("2800:200:e840:1235::1")).toBe("2800:200:e840:1235::/64");
  });

  it("IPv4 cuenta por dirección, también escrita como IPv6", () => {
    expect(agruparIp(VECINO)).toBe(VECINO);
    expect(agruparIp(`::ffff:${VECINO}`)).toBe(VECINO);
    expect(agruparIp("::ffff:c830:e182")).toBe(VECINO);
    expect(agruparIp("nada")).toBeNull();
  });
});

describe("lo que sigue hacia el backend", () => {
  it("lleva la IP y el secreto, y pisa los que mande el cliente", () => {
    const salida = cabecerasParaBackend(
      cabeceras({ "x-forwarded-for": VECINO, "x-vecino-ip": "9.9.9.9", "x-vecino-proxy": "adivino", cookie: "a=b" }),
      EN_VERCEL,
    );
    expect(salida?.get("x-vecino-ip")).toBe(VECINO);
    expect(salida?.get("x-vecino-proxy")).toBe(SECRETO);
    expect(salida?.get("cookie")).toBe("a=b");
  });

  it("si no sabe la IP, no deja pasar la que inventó el cliente", () => {
    expect(cabecerasParaBackend(cabeceras({ "x-vecino-ip": "9.9.9.9" }), EN_VERCEL)?.has("x-vecino-ip")).toBe(false);
  });

  it("sin un secreto que sirva, o fuera de Vercel, no toca nada", () => {
    const entrada = cabeceras({ "x-forwarded-for": VECINO });
    for (const env of [{}, { VERCEL: "1" }, { PROXY_SECRET: "corto", VERCEL: "1" }, { PROXY_SECRET: SECRETO }]) {
      expect(cabecerasParaBackend(entrada, env)).toBeNull();
    }
    // Un salto de linea al pegarlo no lo rompe, pero uno en medio no es un secreto.
    expect(cabecerasParaBackend(entrada, { ...EN_VERCEL, PROXY_SECRET: `${SECRETO}\n` })?.get("x-vecino-proxy")).toBe(SECRETO);
    expect(esSecretoDeProxy(`${SECRETO}\n${SECRETO}`)).toBe(false);
  });
});

describe("middleware de la API", () => {
  afterEach(() => vi.unstubAllEnvs());
  const llamar = () =>
    middleware(new NextRequest("https://ejemplo.test/api/reportes", { headers: { "x-forwarded-for": VECINO } }));

  it("con el secreto cambia la petición; sin él la deja como estaba", () => {
    vi.stubEnv("VERCEL", "1");
    vi.stubEnv("PROXY_SECRET", "");
    expect(llamar().headers.has("x-middleware-override-headers")).toBe(false);
    vi.stubEnv("PROXY_SECRET", SECRETO);
    const respuesta = llamar();
    expect(respuesta.headers.get("x-middleware-request-x-vecino-ip")).toBe(VECINO);
    // En la respuesta solo va como instruccion interna de Next, nunca como cabecera propia.
    expect(respuesta.headers.has("x-vecino-proxy")).toBe(false);
  });

  it("corre en las mismas rutas que se reenvían, sin Auth.js", async () => {
    vi.stubEnv("BACKEND_URL", "https://api.ejemplo.test");
    const reglas = await configNext.rewrites?.();
    expect(Array.isArray(reglas) ? reglas.map((r) => r.source) : reglas).toEqual([config.matcher]);
  });
});
