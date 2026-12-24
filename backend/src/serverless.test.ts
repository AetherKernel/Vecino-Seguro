import { EventEmitter } from "node:events";
import { readFileSync } from "node:fs";
import type pg from "pg";
import { describe, expect, it, vi } from "vitest";
import type { RegistroLog } from "./app";
import { exigirConexionDirecta } from "./db/conexion-directa";
import { crearRepositorioPostgres, type OpcionesPostgres } from "./db/postgres";
import type { Repositorio } from "./puertos";
import { RepositorioMemoria } from "./pruebas/repositorio-memoria";
import { crearManejadorDeFuncion, POOL_FUNCIONES } from "./serverless";

const URL_BD = "postgres://vecino:clave-secreta@bd-pooler.ejemplo.test:5432/vecino";
const COMPLETO = { AUTH_SECRET: "secreto-de-auth-0123456789", DATABASE_URL: URL_BD };
const pedir = (ruta: string) => new Request(`https://ensayo.test${ruta}`);

function montarFuncion(env: Record<string, string | undefined>, falla?: Error) {
  const logs: RegistroLog[] = [];
  const crearRepositorio = vi.fn((_opciones: OpcionesPostgres) => {
    if (falla) throw falla;
    return new RepositorioMemoria();
  });
  return { logs, crearRepositorio, atender: crearManejadorDeFuncion({ env, crearRepositorio, log: (r) => logs.push(r) }) };
}

describe("entrada para funciones (ADR-124)", () => {
  it("no crea nada hasta la primera peticion y despues reutiliza la misma app", async () => {
    const m = montarFuncion(COMPLETO);
    expect(m.crearRepositorio).not.toHaveBeenCalled();

    const [salud, lista] = await Promise.all([m.atender(pedir("/api/salud")), m.atender(pedir("/api/reportes"))]);
    expect(salud.status).toBe(200);
    expect(await lista.json()).toEqual({ ok: true, reportes: [] });
    await m.atender(pedir("/api/registro"));
    expect(m.crearRepositorio).toHaveBeenCalledTimes(1);
  });

  it("pide un pool pequeno, con espera maxima, y entrega el pool a quien lo monta", () => {
    expect(POOL_FUNCIONES.maxConexiones).toBeGreaterThanOrEqual(3);
    expect(POOL_FUNCIONES.maxConexiones).toBeLessThanOrEqual(5);

    let pool: pg.Pool | undefined;
    crearRepositorioPostgres({ urlConexion: URL_BD, ...POOL_FUNCIONES, alCrearPool: (p) => (pool = p) });
    expect(pool?.options).toMatchObject({
      max: POOL_FUNCIONES.maxConexiones,
      connectionTimeoutMillis: POOL_FUNCIONES.esperaConexionMs,
      idleTimeoutMillis: POOL_FUNCIONES.ociosaMs,
    });
    expect(pool?.totalCount).toBe(0);
  });

  it("el contenedor conserva sus valores: 10 conexiones y los tiempos por defecto de pg", () => {
    let pool: pg.Pool | undefined;
    crearRepositorioPostgres({ urlConexion: URL_BD, alCrearPool: (p) => (pool = p) });
    expect(pool?.options.max).toBe(10);
    expect(pool?.options.connectionTimeoutMillis).toBeUndefined();
    expect(pool?.options.idleTimeoutMillis).toBe(10_000);
  });

  it.each([
    ["DATABASE_URL", { AUTH_SECRET: COMPLETO.AUTH_SECRET }],
    ["AUTH_SECRET", { DATABASE_URL: URL_BD }],
    ["SESION_DEMO", { ...COMPLETO, SESION_DEMO: "1", VERCEL: "1" }],
  ])("sin configuracion valida (%s) responde 503 generico y anota el motivo una vez", async (nombre, env) => {
    const m = montarFuncion(env);
    const r = await m.atender(pedir("/api/reportes"));
    const texto = await r.text();
    await m.atender(pedir("/api/salud"));

    expect(r.status).toBe(503);
    expect(r.headers.get("cache-control")).toBe("no-store");
    expect(texto).not.toMatch(/DATABASE_URL|AUTH_SECRET|SESION_DEMO/);
    expect(m.logs).toHaveLength(1);
    expect(JSON.stringify(m.logs)).toContain(nombre);
    expect(JSON.stringify(m.logs)).not.toMatch(/clave-secreta|secreto-de-auth/);
    expect(m.crearRepositorio).not.toHaveBeenCalled();
  });

  it("un error inesperado tampoco filtra la cadena de conexion", async () => {
    const m = montarFuncion(COMPLETO, new TypeError(`no se pudo leer ${URL_BD}`));
    const r = await m.atender(pedir("/api/salud"));
    expect(r.status).toBe(503);
    expect(await r.text()).not.toContain("clave-secreta");
    expect(JSON.stringify(m.logs)).toContain("TypeError");
    expect(JSON.stringify(m.logs)).not.toContain("clave-secreta");
  });

  it("no termina el proceso ni importa servidor.ts", () => {
    const codigo = readFileSync(new URL("./serverless.ts", import.meta.url), "utf8");
    expect(codigo).not.toMatch(/process\.(exit|on)\(/);
    expect(codigo).not.toMatch(/from "\.\/servidor"|@hono\/node-server/);
  });
});

describe("conexion prestada por el pool", () => {
  /** Conexion falsa: `alConsultar` decide que pasa en cada consulta. */
  function repositorioCon(alConsultar: (sql: string, conexion: EventEmitter) => Promise<unknown>) {
    const release = vi.fn();
    const conexion: EventEmitter = Object.assign(new EventEmitter(), {
      release,
      query: (sql: string) => alConsultar(sql, conexion),
    });
    const repo = crearRepositorioPostgres({
      urlConexion: URL_BD,
      alCrearPool: (pool) => void (pool.connect = (() => Promise.resolve(conexion)) as unknown as typeof pool.connect),
    });
    return { repo, conexion, release };
  }
  const borrar = (repo: Repositorio) => repo.borrarReporte("id-de-prueba", "0xabc", 0);

  it("un corte a mitad de la transaccion falla esa peticion, no el proceso, y descarta la conexion", async () => {
    const corte = new Error("Connection terminated unexpectedly");
    const { repo, conexion, release } = repositorioCon((_sql, c) => {
      // Sin manejador, `emit("error")` lanza: en Node, una excepcion sin atrapar.
      c.emit("error", corte);
      return Promise.reject(new Error("consulta cortada"));
    });
    await expect(borrar(repo)).rejects.toThrow("consulta cortada");
    expect(release).toHaveBeenCalledWith(expect.any(Error));
    expect(() => conexion.emit("error", corte)).not.toThrow();
  });

  it("si la consulta falla pero la conexion sigue bien, vuelve al pool sin manejadores de mas", async () => {
    const { repo, conexion, release } = repositorioCon((sql) =>
      /^(BEGIN|ROLLBACK)/.test(sql) ? Promise.resolve({ rows: [] }) : Promise.reject(new Error("dato invalido")),
    );
    await expect(borrar(repo)).rejects.toThrow("dato invalido");
    expect(release).toHaveBeenCalledWith(undefined);
    expect(conexion.listenerCount("error")).toBe(0);
  });
});

describe("conexion agrupada (PgBouncer en modo transaccion)", () => {
  it("el repositorio de la API no usa nada que dependa de la sesion de Postgres", () => {
    const sql = readFileSync(new URL("./db/postgres.ts", import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    expect(sql).not.toMatch(/pg_(try_)?advisory_(lock|unlock)/);
    expect(sql).not.toMatch(/["'`]\s*(SET|RESET|LISTEN|NOTIFY|PREPARE|DECLARE|LOAD)\s/i);
    expect(sql).not.toMatch(/\bTEMP(ORARY)?\s+TABLE\b/i);
  });

  it("migrar y sembrar rechazan la direccion agrupada y aceptan la directa", () => {
    expect(() => exigirConexionDirecta(URL_BD)).toThrow(/-pooler/);
    expect(() => exigirConexionDirecta(URL_BD)).not.toThrow(/clave-secreta/);
    expect(() => exigirConexionDirecta("postgres://u:c@bd.ejemplo.test/vecino")).not.toThrow();
    expect(() => exigirConexionDirecta("postgres://u:c@localhost:55432/bd-pooler")).not.toThrow();
  });
});
