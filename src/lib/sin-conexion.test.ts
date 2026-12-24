import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { runInNewContext } from "node:vm";
import { describe, expect, it, vi } from "vitest";
import { TELEFONOS_EMERGENCIA } from "./emergencias";
import { estiloPorDefecto } from "./estilos/catalogo";

const leer = (ruta: string) => readFileSync(join(process.cwd(), ruta), "utf8").replaceAll("\r\n", "\n");
const PAGINA = leer("public/sin-conexion.html");
const GUION = leer("public/sw.js");
const ORIGEN = "https://vecino.test";

type Manejador = (evento: Record<string, unknown>) => void;

/** Corre `public/sw.js` con un navegador falso. `cajas`: cache -> ruta -> respuesta. */
function montar(opciones: { guion?: string; cajas?: Record<string, Record<string, string>>; red?: () => Promise<unknown> } = {}) {
  const cajas = new Map(Object.entries(opciones.cajas ?? {}).map(([n, c]) => [n, new Map(Object.entries(c))]));
  const manejadores = new Map<string, Manejador>();
  const red = vi.fn(opciones.red ?? (() => Promise.reject(new TypeError("Failed to fetch"))));
  const guardados: string[] = [];
  runInNewContext(opciones.guion ?? GUION, {
    self: {
      addEventListener: (tipo: string, m: Manejador) => manejadores.set(tipo, m),
      skipWaiting: vi.fn(),
      clients: { claim: () => Promise.resolve() },
      location: { origin: ORIGEN },
    },
    URL,
    Request: class {
      constructor(
        readonly url: string,
        readonly opciones: RequestInit,
      ) {}
    },
    fetch: red,
    caches: {
      keys: () => Promise.resolve([...cajas.keys()]),
      delete: (nombre: string) => Promise.resolve(cajas.delete(nombre)),
      open: (nombre: string) => {
        const caja = cajas.get(nombre) ?? new Map<string, string>();
        cajas.set(nombre, caja);
        return Promise.resolve({
          add: (r: { url: string }) => {
            guardados.push(r.url);
            caja.set(r.url, "pagina");
            return Promise.resolve();
          },
          match: (ruta: string) => Promise.resolve(caja.get(ruta)),
        });
      },
    },
  });

  const ciclo = async (tipo: "install" | "activate") => {
    const esperas: unknown[] = [];
    manejadores.get(tipo)?.({ waitUntil: (p: unknown) => esperas.push(p) });
    await Promise.all(esperas);
  };
  /** Lo que respondio el service worker, o "navegador" si no intervino. */
  const pedir = async (ruta: string, mode = "navigate", method = "GET") => {
    let respuesta: unknown = "navegador";
    manejadores.get("fetch")?.({
      request: { url: new URL(ruta, ORIGEN).href, mode, method },
      respondWith: (r: unknown) => (respuesta = r),
    });
    return respuesta;
  };
  return { cajas, ciclo, pedir, red, guardados, manejadores };
}

describe("página sin conexión (ADR-127)", () => {
  it("lleva los tres números con tel:, sirve sin JavaScript y no pide nada más", () => {
    for (const t of TELEFONOS_EMERGENCIA) {
      expect(PAGINA).toContain(`href="tel:${t.numero}" aria-label="${t.numero} ${t.nombre}: llamar"`);
    }
    expect(PAGINA.match(/href="tel:/g)).toHaveLength(TELEFONOS_EMERGENCIA.length);
    expect(PAGINA).not.toMatch(/<script|<link|<img|\bsrc=|url\(|@import|https?:/i);
  });

  it("«Reintentar» recarga sin perder la invitación que va tras «#»; sin JavaScript queda el enlace", () => {
    expect(PAGINA).toContain('<a class="reintentar" href="" onclick="location.reload(); return false">');
    expect(PAGINA.match(/\son\w+=/gi)).toHaveLength(1);
  });

  it("se lee en un celular y usa los colores del estilo de fábrica", () => {
    expect(PAGINA).toContain('<html lang="es">');
    expect(PAGINA).toContain('name="viewport" content="width=device-width');
    for (const [, alto] of PAGINA.matchAll(/min-height: (\d+)px/g)) expect(Number(alto)).toBeGreaterThanOrEqual(44);
    const { fondo, texto, marca, sobreMarca } = estiloPorDefecto().colores;
    expect(PAGINA).toContain(`content="${fondo}"`);
    expect(PAGINA).toContain(`background: ${fondo}; color: ${texto};`);
    expect(PAGINA).toContain(`background: ${marca}; color: ${sobreMarca};`);
  });

  it("sw.js lleva la huella de la página: si no, los teléfonos se quedarían con la anterior", () => {
    const huella = createHash("sha256").update(PAGINA).digest("hex").slice(0, 12);
    expect(GUION).toContain(`const HUELLA = "${huella}";`);
  });

  it("la app instala el service worker al abrirse", () => {
    expect(leer("src/app/layout.tsx")).toContain("<RegistroSinConexion />");
  });
});

describe("service worker: solo navegaciones, siempre la red primero", () => {
  it("al instalarse guarda esa página y nada más", async () => {
    const m = montar();
    await m.ciclo("install");
    expect(m.guardados).toEqual(["/sin-conexion.html"]);
  });

  it("si la navegación falla, muestra la página guardada", async () => {
    const m = montar();
    await m.ciclo("install");
    expect(await m.pedir("/reportar")).toBe("pagina");
    expect(await m.pedir("/mapa?x=1")).toBe("pagina");
  });

  it("con red entrega lo que llega, también un error del servidor, y no guarda nada", async () => {
    const m = montar({ red: () => Promise.resolve("de la red") });
    await m.ciclo("install");
    expect(await m.pedir("/reportar")).toBe("de la red");
    expect(m.red).toHaveBeenCalledTimes(1);
    expect(m.guardados).toEqual(["/sin-conexion.html"]);
    expect([...m.cajas.values()].map((c) => c.size)).toEqual([1]);
  });

  it.each([
    ["/api/reportes", "navigate", "GET"],
    ["/api/auth/callback/google?code=x", "navigate", "GET"],
    ["/api", "navigate", "GET"],
    ["/api/auth/signin/google", "navigate", "POST"],
    ["/reportar", "navigate", "POST"],
    ["/reportar?_rsc=abc", "cors", "GET"],
    ["/_next/static/chunks/a.js", "no-cors", "GET"],
    ["https://otro.test/", "navigate", "GET"],
  ])("no toca %s (%s, %s)", async (ruta, modo, metodo) => {
    const m = montar();
    await m.ciclo("install");
    expect(await m.pedir(ruta, modo, metodo)).toBe("navegador");
    expect(m.red).not.toHaveBeenCalled();
  });

  it("sin copia guardada, el error es el del navegador", async () => {
    await expect(montar().pedir("/reportar")).rejects.toThrow("Failed to fetch");
  });

  it("una versión nueva retira la caché anterior y deja las que no son suyas", async () => {
    const m = montar({ cajas: { "vecino-seguro-sin-conexion-vieja": { "/sin-conexion.html": "vieja" }, otra: {} } });
    await m.ciclo("install");
    await m.ciclo("activate");
    expect(m.cajas.size).toBe(2);
    expect(m.cajas.has("otra")).toBe(true);
    expect(m.cajas.has("vecino-seguro-sin-conexion-vieja")).toBe(false);
    expect(await m.pedir("/mapa")).toBe("pagina");
  });

  it("apagado deja de interceptar, borra lo guardado y conserva las notificaciones", async () => {
    const guion = GUION.replace("const SIN_CONEXION = true;", "const SIN_CONEXION = false;");
    expect(guion).not.toBe(GUION);
    const m = montar({ guion, cajas: { "vecino-seguro-sin-conexion-vieja": { "/sin-conexion.html": "vieja" } } });
    await m.ciclo("install");
    await m.ciclo("activate");
    expect(m.guardados).toEqual([]);
    expect(m.cajas.size).toBe(0);
    expect(m.manejadores.has("fetch")).toBe(false);
    expect(m.manejadores.has("notificationclick")).toBe(true);
  });
});
