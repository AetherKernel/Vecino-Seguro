import { describe, expect, it, vi } from "vitest";
import { exigirBaseDePruebas, urlAgrupada } from "./pruebas-bd";

const NEON = "postgres://vecino:clave-secreta@ep-temporal-123.sa-east-1.aws.neon.tech/pruebas?sslmode=require";
const CONFIRMADA = { PRUEBAS_RAMA_TEMPORAL: "ep-temporal-123" };

function mensaje(url: string, env: Record<string, string | undefined> = {}): string {
  try {
    exigirBaseDePruebas(url, env);
    return "";
  } catch (error) {
    return error instanceof Error ? `${error.message} ${JSON.stringify(error)}` : "otro";
  }
}

describe("freno de las pruebas que escriben en Postgres", () => {
  it("deja pasar una base local y una rama temporal nombrada a proposito", () => {
    expect(mensaje("postgres://vecino:solo-ci@localhost:5432/vecino_pruebas")).toBe("");
    expect(mensaje(NEON, CONFIRMADA)).toBe("");
  });

  it("frena la base de Ensayo aunque la rama este confirmada", () => {
    expect(mensaje(NEON.replace("/pruebas?", "/barrio_ensayo?"), CONFIRMADA)).toContain("barrio_ensayo");
    expect(mensaje("postgres://vecino:clave@localhost/barrio_ensayo")).toContain("barrio_ensayo");
  });

  it("frena una base remota sin confirmar o con otro endpoint, y la direccion agrupada", () => {
    expect(mensaje(NEON)).toContain("PRUEBAS_RAMA_TEMPORAL");
    expect(mensaje(NEON, { PRUEBAS_RAMA_TEMPORAL: "ep-otra-456" })).toContain("PRUEBAS_RAMA_TEMPORAL");
    expect(mensaje(NEON.replace("-123.", "-123-pooler."), CONFIRMADA)).toContain("-pooler");
  });

  it("frena una URL sin base o con parametros que cambian a donde se conecta", () => {
    expect(mensaje(NEON.replace("/pruebas?", "?"), CONFIRMADA)).toContain("la base");
    expect(mensaje(NEON.replace("/pruebas?", "/?"), CONFIRMADA)).toContain("la base");
    expect(mensaje(`${NEON}&channel_binding=require`, CONFIRMADA)).toBe("");
    for (const otro of ["host=ep-ensayo-9.neon.tech", "port=1", "user=x", "options=-c%20search_path%3Dpublic"]) {
      expect(mensaje(`${NEON}&${otro}`, CONFIRMADA), otro).toContain("parametros");
      expect(mensaje(`postgres://vecino:clave@localhost/pruebas?${otro}`), otro).toContain("parametros");
    }
  });

  it("no hereda PG* del entorno", async () => {
    vi.stubEnv("PGHOST", "bd-ajena.ejemplo.test");
    vi.stubEnv("PGOPTIONS", "-c search_path=public");
    vi.resetModules();
    await import("./pruebas-bd");
    expect(Object.keys(process.env).filter((clave) => /^PG[A-Z]/.test(clave))).toEqual([]);
    vi.unstubAllEnvs();
  });

  it("ningun mensaje muestra la URL", () => {
    const casos = [
      mensaje(`${NEON}&host=ep-temporal-9.neon.tech`, CONFIRMADA),
      mensaje(NEON.replace("/pruebas?", "?"), CONFIRMADA),
      mensaje(NEON.replace("/pruebas?", "/%E0?"), CONFIRMADA),
      mensaje(NEON), mensaje("vecino:clave-secreta@ep-temporal-123"), mensaje(NEON.replace("-123.", "-123-pooler."))];
    for (const texto of casos) {
      expect(texto).not.toBe("");
      expect(texto).not.toMatch(/clave-secreta|ep-temporal|neon\.tech/);
    }
  });

  it("la direccion agrupada sale de la directa, solo en Neon", () => {
    expect(new URL(urlAgrupada(NEON) ?? "").hostname).toBe("ep-temporal-123-pooler.sa-east-1.aws.neon.tech");
    expect(urlAgrupada("postgres://vecino:solo-ci@localhost:5432/vecino_pruebas")).toBeNull();
    expect(urlAgrupada(undefined)).toBeNull();
  });
});
