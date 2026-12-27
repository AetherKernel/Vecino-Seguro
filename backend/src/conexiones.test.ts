import { readFileSync } from "node:fs";
import type pg from "pg";
import { afterEach, describe, expect, it } from "vitest";
import { MAX_EN_CURSO } from "./config";
import { crearRepositorioPostgres, POOL_CONTENEDOR } from "./db/postgres";
import { crearEsquemaDePrueba, URL_PRUEBAS, type EsquemaDePrueba } from "./db/pruebas-bd";
import { esBaseSaturada } from "./http/errores";
import { montar, pedir } from "./pruebas/ayudas";

/** Conexiones a la base: que quepan siempre y que, si no alcanzan, el vecino lo sepa (ADR-153). */

const deTerraform = (archivo: string) =>
  readFileSync(new URL(`../../infra/terraform/${archivo}`, import.meta.url), "utf8");

const numero = (texto: string, patron: RegExp): number => {
  const valor = Number(patron.exec(texto)?.[1]);
  if (!Number.isInteger(valor)) throw new Error(`No se encontro ${patron.source}`);
  return valor;
};

/** db-g1-small: 50 por defecto (Cloud SQL, «Configure database flags»), menos 3 para superusuarios (PostgreSQL 16). */
const LIBRES = 50 - 3;
/** El job de migraciones y dos personas conectadas a mano. */
const OTRAS = 3;

const llena = () => Object.assign(new Error("remaining connection slots are reserved"), { code: "53300" });

describe("presupuesto de conexiones", () => {
  const principal = deTerraform("main.tf");

  it("la base es la que se uso para el calculo", () => {
    expect(principal).toMatch(/tier\s+= "db-g1-small"/);
    expect(principal).not.toMatch(/max_connections/);
  });

  it("dos revisiones completas caben con el mayor numero de instancias que acepta Terraform", () => {
    const tope = numero(deTerraform("variables.tf"), /var\.max_instancias <= (\d+)/);
    expect(2 * tope * POOL_CONTENEDOR.maxConexiones + OTRAS).toBeLessThanOrEqual(LIBRES);
  });

  it("en produccion queda sitio para que Cloud Run pase un momento del maximo", () => {
    const instancias = numero(deTerraform("prod.tfvars"), /max_instancias\s+= (\d+)/);
    expect((2 * instancias + 2) * POOL_CONTENEDOR.maxConexiones + OTRAS).toBeLessThanOrEqual(LIBRES);
  });

  it("Cloud Run deja pasar mas peticiones de las que la API atiende, para que ella responda el exceso", () => {
    const admite = numero(principal, /max_instance_request_concurrency = (\d+)/);
    expect(admite).toBeGreaterThanOrEqual(2 * MAX_EN_CURSO);
  });

  it("el contenedor usa esos valores", () => {
    expect(readFileSync(new URL("./servidor.ts", import.meta.url), "utf8")).toContain("...POOL_CONTENEDOR");
    let pool: pg.Pool | undefined;
    crearRepositorioPostgres({
      urlConexion: "postgresql://nadie:inventada@127.0.0.1:1/ninguna",
      ...POOL_CONTENEDOR,
      alCrearPool: (p) => (pool = p),
    });
    expect(pool?.options).toMatchObject({
      max: 5,
      connectionTimeoutMillis: 3_000,
      statement_timeout: 5_000,
      idle_in_transaction_session_timeout: 5_000,
    });
  });
});

describe("respuesta con la base llena", () => {
  it("dice que hay muchos vecinos conectados, con 503, y no «algo salio mal»", async () => {
    const m = montar();
    m.repo.listarReportes = () => Promise.reject(llena());
    const r = await pedir(m, "GET", "/api/reportes");
    expect(r.status).toBe(503);
    expect(r.json).toEqual({
      ok: false,
      codigo: "servicio_ocupado",
      mensaje: "Hay muchos vecinos conectados a la vez. Intenta de nuevo en un momento.",
      proximoPermitidoEn: null,
    });
    expect(m.logs).toContainEqual(expect.objectContaining({ nivel: "warn", evento: "base_saturada", codigo: "53300" }));
  });

  it("los demas fallos siguen siendo un error interno", async () => {
    const m = montar();
    m.repo.listarReportes = () => Promise.reject(Object.assign(new Error("x"), { code: "42P01" }));
    expect((await pedir(m, "GET", "/api/reportes")).json).toMatchObject({ codigo: "error_interno" });
  });

  it("los sismos se entregan igual: salen de la memoria", async () => {
    const m = montar({ peticion: () => Promise.resolve(Response.json([])) });
    m.repo.consumirCuota = () => Promise.reject(llena());
    expect((await pedir(m, "GET", "/api/sismos")).status).toBe(200);
    m.repo.consumirCuota = () => Promise.reject(new Error("otra cosa"));
    expect((await pedir(m, "GET", "/api/sismos")).status).toBe(500);
  });
});

describe("mas peticiones de las que se alcanzan a atender", () => {
  it("rechaza enseguida lo que sobra, sin tocar la base; la salud y los sismos pasan, y despues todo vuelve", async () => {
    const m = montar({ peticion: () => Promise.resolve(Response.json([])) });
    const listar = m.repo.listarReportes.bind(m.repo);
    let soltar = () => {};
    const espera = new Promise<void>((resolver) => (soltar = resolver));
    let lecturas = 0;
    m.repo.listarReportes = async (opciones) => {
      lecturas += 1;
      await espera;
      return listar(opciones);
    };
    const leer = (i: number) => pedir(m, "GET", "/api/reportes", { ip: `203.0.113.${i.toString()}` });

    const dentro = Array.from({ length: MAX_EN_CURSO }, (_, i) => leer(i));
    await expect.poll(() => lecturas).toBe(MAX_EN_CURSO);
    const fuera = await leer(200);
    expect(fuera.status).toBe(503);
    expect(fuera.json).toMatchObject({ codigo: "servicio_ocupado" });
    expect(lecturas).toBe(MAX_EN_CURSO);
    expect((await pedir(m, "GET", "/api/salud")).status).toBe(200);
    expect((await pedir(m, "GET", "/api/sismos")).status).toBe(200);

    soltar();
    expect((await Promise.all(dentro)).every((r) => r.status === 200)).toBe(true);
    expect((await leer(201)).status).toBe(200);
  });
});

describe.skipIf(!URL_PRUEBAS)("esperas con Postgres", () => {
  let esquema: EsquemaDePrueba;
  let pool: pg.Pool | undefined;

  afterEach(async () => {
    await pool?.end();
    await esquema.eliminar();
  });

  const abrir = async (opciones: { esperaConexionMs?: number; esperaConsultaMs?: number }) => {
    esquema = await crearEsquemaDePrueba();
    crearRepositorioPostgres({ urlConexion: esquema.url, maxConexiones: 1, ...opciones, alCrearPool: (p) => (pool = p) });
    if (!pool) throw new Error("sin pool");
    return pool;
  };
  const falloDe = (consulta: Promise<unknown>) => consulta.then(() => null, (error: unknown) => error);

  it("sin conexion libre a tiempo, se reconoce como base llena", async () => {
    // Un segundo: la primera conexion tambien cuenta, y en un equipo cargado tarda.
    const p = await abrir({ esperaConexionMs: 1_000 });
    const ocupada = await p.connect();
    try {
      expect(esBaseSaturada(await falloDe(p.query("SELECT 1")))).toBe(true);
    } finally {
      ocupada.release();
    }
  });

  it("una consulta que pasa del tope se corta y se reconoce como base llena", async () => {
    const p = await abrir({ esperaConsultaMs: 100 });
    expect(esBaseSaturada(await falloDe(p.query("SELECT pg_sleep(5)")))).toBe(true);
    expect((await p.query("SELECT 1")).rowCount).toBe(1);
  });
});
