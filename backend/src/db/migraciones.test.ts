import { copyFile, mkdir, mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { aplicarMigraciones, leerMigraciones } from "./migraciones";
import { CARPETA_MIGRACIONES, URL_PRUEBAS, crearEsquemaDePrueba, type EsquemaDePrueba } from "./pruebas-bd";

describe("leerMigraciones (sin base de datos)", () => {
  it("lee las migraciones del repo en orden y con nombres validos", async () => {
    const migraciones = await leerMigraciones(CARPETA_MIGRACIONES);
    expect(migraciones.length).toBeGreaterThanOrEqual(3);
    const versiones = migraciones.map((m) => m.version);
    expect(versiones).toEqual([...versiones].sort());
    expect(versiones[0]).toMatch(/^0001_/);
  });

  it("rechaza nombres que no siguen NNNN_nombre.sql", async () => {
    const carpeta = await mkdtemp(join(tmpdir(), "vs-mig-"));
    try {
      await writeFile(join(carpeta, "uno.sql"), "SELECT 1");
      await expect(leerMigraciones(carpeta)).rejects.toThrow(/invalido/);
    } finally {
      await rm(carpeta, { recursive: true, force: true });
    }
  });

  it("rechaza numeros repetidos", async () => {
    const carpeta = await mkdtemp(join(tmpdir(), "vs-mig-"));
    try {
      await writeFile(join(carpeta, "0001_a.sql"), "SELECT 1");
      await writeFile(join(carpeta, "0001_b.sql"), "SELECT 1");
      await expect(leerMigraciones(carpeta)).rejects.toThrow(/repetido/);
    } finally {
      await rm(carpeta, { recursive: true, force: true });
    }
  });
});

describe.skipIf(!URL_PRUEBAS)("aplicarMigraciones (Postgres real)", () => {
  let esquema: EsquemaDePrueba;
  let carpetaTemporal: string;

  beforeEach(async () => {
    esquema = await crearEsquemaDePrueba({ migrar: false });
    carpetaTemporal = await mkdtemp(join(tmpdir(), "vs-mig-"));
  });

  afterEach(async () => {
    await esquema.eliminar();
    await rm(carpetaTemporal, { recursive: true, force: true });
  });

  async function tablas(): Promise<string[]> {
    const { rows } = await esquema.consultar<{ table_name: string }>(
      "SELECT table_name FROM information_schema.tables WHERE table_schema = $1 ORDER BY table_name",
      [esquema.esquema],
    );
    return rows.map((fila) => fila.table_name);
  }

  it("aplica todo la primera vez, no repite nada la segunda y crea las tablas minimas", async () => {
    const esperadas = (await readdir(CARPETA_MIGRACIONES)).filter((n) => n.endsWith(".sql")).map((n) => n.slice(0, -4));

    expect(await aplicarMigraciones(esquema.url, CARPETA_MIGRACIONES)).toEqual(esperadas);
    expect(await aplicarMigraciones(esquema.url, CARPETA_MIGRACIONES)).toEqual([]);

    expect(await tablas()).toEqual(
      expect.arrayContaining([
        "buzon_circulo",
        "corroboraciones",
        "limites_tasa",
        "registro_hashes",
        "reportes",
        "schema_migrations",
      ]),
    );
    const { rows } = await esquema.consultar<{ version: string }>("SELECT version FROM schema_migrations ORDER BY version");
    expect(rows.map((fila) => fila.version)).toEqual(esperadas);
  });

  it("dos arranques simultaneos aplican cada migracion una sola vez", async () => {
    const [a, b] = await Promise.all([
      aplicarMigraciones(esquema.url, CARPETA_MIGRACIONES),
      aplicarMigraciones(esquema.url, CARPETA_MIGRACIONES),
    ]);
    const totales = (await readdir(CARPETA_MIGRACIONES)).filter((n) => n.endsWith(".sql")).length;
    expect(a.length + b.length).toBe(totales);
  });

  it("una migracion que falla no deja nada a medias y no se anota", async () => {
    await writeFile(join(carpetaTemporal, "0001_ok.sql"), "CREATE TABLE ejemplo_a (id int);");
    await writeFile(join(carpetaTemporal, "0002_rota.sql"), "CREATE TABLE ejemplo_b (id int); SELECT * FROM no_existe;");

    await expect(aplicarMigraciones(esquema.url, carpetaTemporal)).rejects.toThrow(/no_existe/);

    const nombres = await tablas();
    expect(nombres).toContain("ejemplo_a");
    expect(nombres).not.toContain("ejemplo_b");
    const { rows } = await esquema.consultar<{ version: string }>("SELECT version FROM schema_migrations");
    expect(rows.map((fila) => fila.version)).toEqual(["0001_ok"]);
  });

  it("aborta si una migracion ya aplicada cambio de contenido", async () => {
    await writeFile(join(carpetaTemporal, "0001_ok.sql"), "CREATE TABLE ejemplo_a (id int);");
    await aplicarMigraciones(esquema.url, carpetaTemporal);

    await writeFile(join(carpetaTemporal, "0001_ok.sql"), "CREATE TABLE ejemplo_a (id int, extra int);");
    await expect(aplicarMigraciones(esquema.url, carpetaTemporal)).rejects.toThrow(/no se editan/);
  });

  it("aplica las nuevas aunque las anteriores ya estuvieran", async () => {
    const carpeta = join(carpetaTemporal, "copia");
    await mkdir(carpeta);
    await copyFile(join(CARPETA_MIGRACIONES, "0001_registro_hashes.sql"), join(carpeta, "0001_registro_hashes.sql"));
    expect(await aplicarMigraciones(esquema.url, carpeta)).toEqual(["0001_registro_hashes"]);

    await writeFile(join(carpeta, "0002_extra.sql"), "CREATE TABLE extra (id int);");
    expect(await aplicarMigraciones(esquema.url, carpeta)).toEqual(["0002_extra"]);
  });
});
