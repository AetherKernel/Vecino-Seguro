import { PROXY_API, esSecretoDeProxy } from "./api/contrato";

/**
 * IP real de quien llama cuando Cloudflare va delante de Vercel (ADR-132).
 *
 * Vercel pisa `x-forwarded-for` con la IP que se le conecta. Detras del proxy esa IP es la de un
 * nodo de Cloudflare, y todos los vecinos de ese nodo compartirian un cupo. Se cree en
 * `CF-Connecting-IP` solo si la IP que vio Vercel es de Cloudflare Y se pidio nuestro dominio: por
 * Cloudflare pasa cualquiera que tenga una cuenta ahi, y podria apuntarla a la direccion .vercel.app.
 *
 * Funciones puras: las usa `src/middleware.ts` y se prueban sin Next.
 */

/** Los dominios que pasan por nuestro Cloudflare. DOMINIO_CLOUDFLARE los reemplaza. */
export const DOMINIOS_CLOUDFLARE: readonly string[] = ["www.vecinoseguro.tech"];

/** Rangos publicados en https://www.cloudflare.com/ips/, leidos el 2026-12-24. */
export const RANGOS_CLOUDFLARE: readonly string[] = [
  "173.245.48.0/20",
  "103.21.244.0/22",
  "103.22.200.0/22",
  "103.31.4.0/22",
  "141.101.64.0/18",
  "108.162.192.0/18",
  "190.93.240.0/20",
  "188.114.96.0/20",
  "197.234.240.0/22",
  "198.41.128.0/17",
  "162.158.0.0/15",
  "104.16.0.0/13",
  "104.24.0.0/14",
  "172.64.0.0/13",
  "131.0.72.0/22",
  "2400:cb00::/32",
  "2606:4700::/32",
  "2803:f800::/32",
  "2405:b500::/32",
  "2405:8100::/32",
  "2a06:98c0::/29",
  "2c0f:f248::/32",
];

/** Los bytes de una IPv4 (4) o IPv6 (16), o null si el texto no es una IP. */
export function bytesDeIp(texto: string): readonly number[] | null {
  if (texto.length > 45) return null;
  if (!texto.includes(":")) {
    const partes = texto.split(".");
    if (partes.length !== 4 || !partes.every((p) => /^(0|[1-9]\d{0,2})$/.test(p))) return null;
    const bytes = partes.map(Number);
    return bytes.every((b) => b <= 255) ? bytes : null;
  }

  // Un final IPv4 («::ffff:1.2.3.4») se pasa a dos grupos de 16 bits.
  let resto = texto;
  const cola = /^(.*:)(\d+\.\d+\.\d+\.\d+)$/.exec(texto);
  if (cola) {
    const v4 = bytesDeIp(cola[2] ?? "");
    if (!v4) return null;
    const [a = 0, b = 0, c = 0, d = 0] = v4;
    resto = `${cola[1] ?? ""}${(a * 256 + b).toString(16)}:${(c * 256 + d).toString(16)}`;
  }

  const mitades = resto.split("::");
  if (mitades.length > 2) return null;
  const grupos = mitades.map((m) => (m === "" ? [] : m.split(":")));
  const inicio = grupos[0] ?? [];
  const fin = grupos[1] ?? [];
  const faltan = 8 - inicio.length - fin.length;
  if (mitades.length === 2 ? faltan < 1 : faltan !== 0) return null;
  const todos = [...inicio, ...Array<string>(faltan).fill("0"), ...fin];
  if (!todos.every((g) => /^[0-9a-f]{1,4}$/i.test(g))) return null;
  const bytes = todos.flatMap((g) => {
    const n = parseInt(g, 16);
    return [n >> 8, n & 255];
  });

  // Una IPv4 escrita como IPv6 es la misma direccion: cuenta como IPv4.
  const esMapeada = bytes.slice(0, 10).every((b) => b === 0) && bytes[10] === 255 && bytes[11] === 255;
  return esMapeada ? bytes.slice(12) : bytes;
}

function estaEnRango(ip: readonly number[], rango: string): boolean {
  const [base = "", largo = ""] = rango.split("/");
  const red = bytesDeIp(base);
  if (!red || red.length !== ip.length) return false;
  let bits = Number(largo);
  for (let i = 0; bits > 0; i++, bits -= 8) {
    const mascara = bits >= 8 ? 255 : (255 << (8 - bits)) & 255;
    if (((ip[i] ?? 0) & mascara) !== ((red[i] ?? 0) & mascara)) return false;
  }
  return true;
}

export function esIpDeCloudflare(texto: string): boolean {
  const ip = bytesDeIp(texto);
  return ip !== null && RANGOS_CLOUDFLARE.some((rango) => estaEnRango(ip, rango));
}

/** Lista separada por comas; vacia o sin definir, los de siempre. */
export function dominiosCloudflare(valor: string | undefined): readonly string[] {
  const lista = (valor ?? "").split(",").map((d) => d.trim().toLowerCase()).filter(Boolean);
  return lista.length > 0 ? lista : DOMINIOS_CLOUDFLARE;
}

/**
 * La unidad que gasta un cupo, siempre escrita igual. IPv4: la direccion. IPv6: su red /64, que es lo
 * minimo que recibe una casa o un telefono; contando direcciones, cada uno tendria cupos sin fin.
 */
export function agruparIp(texto: string): string | null {
  const ip = bytesDeIp(texto);
  if (!ip) return null;
  if (ip.length === 4) return ip.join(".");
  const grupos = [0, 2, 4, 6].map((i) => ((ip[i] ?? 0) * 256 + (ip[i + 1] ?? 0)).toString(16));
  return `${grupos.join(":")}::/64`;
}

/** La IP de quien llama, con lo que Vercel le entrega a la funcion. null = no se sabe. */
export function ipDeCliente(
  cabeceras: Headers,
  dominios: readonly string[] = DOMINIOS_CLOUDFLARE,
): string | null {
  const conectada = cabeceras.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "";
  if (bytesDeIp(conectada) === null) return null;
  const dominio = (cabeceras.get("host") ?? "").trim().toLowerCase().replace(/:\d+$/, "");
  if (!dominios.includes(dominio) || !esIpDeCloudflare(conectada)) return conectada;
  const anunciada = cabeceras.get("cf-connecting-ip")?.trim() ?? "";
  return bytesDeIp(anunciada) === null ? conectada : anunciada;
}

/**
 * Las cabeceras con las que la peticion sigue hacia el backend, o null para no tocar nada: sin el
 * secreto, o fuera de Vercel (donde `x-forwarded-for` la escribe quien llama), todo queda igual.
 * Lo que el cliente mande con esos dos nombres se descarta siempre.
 */
export function cabecerasParaBackend(
  cabeceras: Headers,
  env: { PROXY_SECRET?: string; VERCEL?: string; DOMINIO_CLOUDFLARE?: string },
): Headers | null {
  const secreto = env.PROXY_SECRET?.trim() ?? "";
  if (env.VERCEL !== "1" || !esSecretoDeProxy(secreto)) return null;

  const salida = new Headers(cabeceras);
  salida.delete(PROXY_API.cabeceraIp);
  salida.set(PROXY_API.cabeceraSecreto, secreto);
  const ip = agruparIp(ipDeCliente(cabeceras, dominiosCloudflare(env.DOMINIO_CLOUDFLARE)) ?? "");
  if (ip !== null) salida.set(PROXY_API.cabeceraIp, ip);
  return salida;
}
