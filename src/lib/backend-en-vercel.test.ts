import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { avisosDeBackend, backendEnVercelActivo } from "../../scripts/reglas-env.mjs";
import configNext from "../../next.config";
// Cargar el backend en frío (Hono, pg, Auth) tarda segundos con la máquina ocupada. Aquí no corre el
// límite de 5 s de cada prueba; `ruta()` solo lo vuelve a evaluar.
import "../app/api/[...ruta]/route";
import "../../backend/src/serverless";

const ENSAYO = { BACKEND_EN_VERCEL: "1", VERCEL: "1", VERCEL_ENV: "preview" };
const VARIABLES = [
  "BACKEND_EN_VERCEL",
  "BACKEND_URL",
  "VERCEL",
  "VERCEL_ENV",
  "VERCEL_TARGET_ENV",
  "NODE_ENV",
  "DATABASE_URL",
  "AUTH_SECRET",
  "SESION_DEMO",
];

function entorno(valores: Record<string, string>): void {
  for (const clave of VARIABLES) vi.stubEnv(clave, valores[clave]);
}

/** La ruta guarda su manejador en el modulo: cada prueba la importa de nuevo. */
async function ruta() {
  vi.resetModules();
  return import("../app/api/[...ruta]/route");
}

const METODOS = ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"] as const;

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("API dentro de Vercel: doble cierre (ADR-124)", () => {
  it("solo se abre con BACKEND_EN_VERCEL=1 y fuera de produccion", () => {
    expect(backendEnVercelActivo(ENSAYO)).toBe(true);
    expect(backendEnVercelActivo({ ...ENSAYO, VERCEL_ENV: "development" })).toBe(true);
    // Fuera de Vercel, solo en desarrollo.
    expect(backendEnVercelActivo({ BACKEND_EN_VERCEL: "1", NODE_ENV: "development" })).toBe(true);
    expect(backendEnVercelActivo({ BACKEND_EN_VERCEL: "1", NODE_ENV: "production" })).toBe(false);

    expect(backendEnVercelActivo({})).toBe(false);
    expect(backendEnVercelActivo({ ...ENSAYO, BACKEND_EN_VERCEL: "0" })).toBe(false);
    expect(backendEnVercelActivo({ ...ENSAYO, BACKEND_EN_VERCEL: "true" })).toBe(false);
    expect(backendEnVercelActivo({ ...ENSAYO, VERCEL_ENV: "production" })).toBe(false);
    expect(backendEnVercelActivo({ ...ENSAYO, VERCEL_TARGET_ENV: "production" })).toBe(false);
    // Lista de permitidos: un entorno que no conocemos queda cerrado.
    expect(backendEnVercelActivo({ ...ENSAYO, VERCEL_ENV: "otro" })).toBe(false);
    // En Vercel y sin saber en que entorno: cerrada.
    expect(backendEnVercelActivo({ BACKEND_EN_VERCEL: "1", VERCEL: "1" })).toBe(false);
    // Con BACKEND_URL manda el reenvio al contenedor.
    expect(backendEnVercelActivo({ ...ENSAYO, BACKEND_URL: "https://api.ejemplo.test" })).toBe(false);
  });

  it.each([
    ["sin la variable", { VERCEL: "1", VERCEL_ENV: "preview" }],
    ["compilada y sin variables de Vercel", { BACKEND_EN_VERCEL: "1", NODE_ENV: "production" }],
    ["en produccion", { ...ENSAYO, VERCEL_ENV: "production", DATABASE_URL: "postgres://x", AUTH_SECRET: "x" }],
  ])("la ruta responde 404 a todos los metodos %s", async (_caso, valores) => {
    entorno(valores);
    const modulo = await ruta();
    for (const metodo of METODOS) {
      const r = await modulo[metodo](new Request("https://ensayo.test/api/salud", { method: metodo }));
      expect(r.status, metodo).toBe(404);
      expect(await r.text(), metodo).toBe("");
    }
  });

  it("entrega el pool a attachDatabasePool, una sola vez: sin eso la instancia se suspende con conexiones abiertas", async () => {
    entorno({ ...ENSAYO, DATABASE_URL: "postgres://u:c@bd.test/v", AUTH_SECRET: "secreto-de-prueba" });
    const attachDatabasePool = vi.fn();
    vi.doMock("@vercel/functions", () => ({ attachDatabasePool }));
    try {
      const { GET } = await ruta();
      await GET(new Request("https://ensayo.test/api/no-existe"));
      await GET(new Request("https://ensayo.test/api/no-existe"));
      expect(attachDatabasePool).toHaveBeenCalledTimes(1);
      expect(attachDatabasePool.mock.calls[0]?.[0]).toMatchObject({ options: { max: 4 }, totalCount: 0 });
    } finally {
      vi.doUnmock("@vercel/functions");
    }
  });

  it("abierta y sin configuracion responde 503 y no dice que falta", async () => {
    entorno(ENSAYO);
    const salida = vi.spyOn(process.stdout, "write").mockReturnValue(true);
    const { GET } = await ruta();
    const r = await GET(new Request("https://ensayo.test/api/salud"));
    expect(r.status).toBe(503);
    expect(await r.text()).not.toMatch(/AUTH_SECRET|DATABASE_URL/);
    expect(salida.mock.calls.flat().join("")).toContain("AUTH_SECRET");
  });
});

describe("con BACKEND_URL gana el reenvio al contenedor", () => {
  const reglas = async () => (await configNext.rewrites?.()) ?? [];

  it("sin la variable no hay reenvio", async () => {
    entorno({});
    expect(await reglas()).toEqual([]);
  });

  it("va en la lista que Next revisa antes que las rutas dinamicas y deja fuera a /api/auth", async () => {
    entorno({ ...ENSAYO, BACKEND_URL: "https://api.ejemplo.test/" });
    const lista = await reglas();
    // Una lista simple equivale a `afterFiles`: antes que [...ruta]. `fallback` iria despues.
    if (!Array.isArray(lista)) throw new Error("el reenvio dejo de ser una lista simple");
    expect(lista).toHaveLength(1);
    expect(lista[0]?.destination).toBe("https://api.ejemplo.test/api/:ruta");

    const patron = new RegExp(`^${(lista[0]?.source ?? "").replace(":ruta", "")}$`);
    for (const si of ["/api/salud", "/api/reportes/abc/denuncias", "/api/authors"]) expect(patron.test(si), si).toBe(true);
    for (const no of ["/api/auth", "/api/auth/session", "/api/auth/callback/google"]) expect(patron.test(no), no).toBe(false);
  });
});

describe("preflight: donde responde la API", () => {
  const completo = { ...ENSAYO, DATABASE_URL: "postgres://u:clave-secreta@bd.test/v", AUTH_SECRET: "secreto" };

  it("el modo api con la API en Vercel o con BACKEND_URL no da aviso", () => {
    expect(avisosDeBackend(completo, "api")).toEqual([]);
    expect(avisosDeBackend({ BACKEND_URL: "https://api.ejemplo.test" }, "api")).toEqual([]);
    expect(avisosDeBackend({}, "simulado")).toEqual([]);
  });

  it("avisa de un PROXY_SECRET que no sirve, sin mostrarlo (ADR-132)", () => {
    expect(avisosDeBackend({ ...completo, PROXY_SECRET: "x".repeat(32) }, "api")).toEqual([]);
    const aviso = avisosDeBackend({ ...completo, PROXY_SECRET: "corto-123" }, "api").join();
    expect(aviso).toContain("PROXY_SECRET");
    expect(aviso).not.toContain("corto-123");
  });

  it("avisa si el modo api no tiene a quien llamar, tambien en produccion", () => {
    expect(avisosDeBackend({}, "api").join()).toContain("no hay backend");
    const enProduccion = avisosDeBackend({ ...completo, VERCEL_ENV: "production" }, "api").join();
    expect(enProduccion).toContain("404");
    expect(enProduccion).toContain("no hay backend");
  });

  it("avisa de lo que falta o sobra sin mostrar valores", () => {
    expect(avisosDeBackend({ ...completo, AUTH_SECRET: "secreto\n" }, "api").join()).toMatch(/AUTH_SECRET tiene espacios/);
    expect(avisosDeBackend({ ...completo, AUTH_SECRET: "secreto\n" }, "api").join()).not.toContain("secreto\n");
    expect(avisosDeBackend({ ...completo, VERCEL: "", VERCEL_ENV: "" }, "api").join()).toContain("npm run dev");
    expect(avisosDeBackend(ENSAYO, "api").join()).toContain("falta DATABASE_URL y AUTH_SECRET");
    expect(avisosDeBackend({ ...completo, SESION_DEMO: "1" }, "api").join()).toContain("SESION_DEMO");
    expect(avisosDeBackend({ ...completo, BACKEND_URL: "https://api.ejemplo.test" }, "api").join()).toContain("gana BACKEND_URL");
    expect(avisosDeBackend({ ...completo, BACKEND_EN_VERCEL: "si" }, "api").join()).toContain("valor 1");
    expect(avisosDeBackend(completo, "simulado").join()).toContain("BACKEND_EN_VERCEL");
    expect(avisosDeBackend({ ...completo, SESION_DEMO: "1" }, "simulado").join()).not.toContain("clave-secreta");
  });
});

describe("el backend dentro del proyecto de Next.js", () => {
  const raiz = process.cwd();

  it("solo lo importa la ruta de la API: nada del backend puede llegar al navegador", () => {
    const quienes = readdirSync(join(raiz, "src"), { recursive: true, encoding: "utf8" })
      .map((f) => f.replaceAll("\\", "/"))
      .filter((f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f))
      .filter((f) =>
        /(from|import\()\s*["'](?:[./]+\/backend\/|hono|pg["']|@vercel\/functions|@auth\/core)/.test(
          readFileSync(join(raiz, "src", f), "utf8"),
        ),
      );
    expect(quienes).toEqual(["app/api/[...ruta]/route.ts"]);
  });

  it("usa las mismas versiones que backend/package.json, tambien en los lockfiles", () => {
    const leer = (f: string) => JSON.parse(readFileSync(join(raiz, f), "utf8")) as Record<string, Record<string, unknown>>;
    const [a, b] = [leer("package.json"), leer("backend/package.json")];
    const [la, lb] = [leer("package-lock.json"), leer("backend/package-lock.json")];
    const version = (l: typeof la, p: string) => (l.packages?.[`node_modules/${p}`] as { version?: string } | undefined)?.version;
    for (const paquete of ["hono", "pg", "@auth/core"]) {
      expect(a.dependencies?.[paquete], paquete).toBe(b.dependencies?.[paquete]);
      expect(version(la, paquete), paquete).toBe(version(lb, paquete));
      expect(version(la, paquete), paquete).toBeTruthy();
    }
    expect(a.devDependencies?.["@types/pg"]).toBe(b.devDependencies?.["@types/pg"]);
  });
});
