import pg from "pg";
import { describe, expect, it } from "vitest";
import { exigirConexionDirecta } from "./conexion-directa";

/**
 * En Cloud Run, DATABASE_URL llega a Cloud SQL por el socket que monta el servicio en /cloudsql
 * (infra/terraform/main.tf): el host va vacio y el socket en el parametro `host`.
 */
const CONEXION = "vecino-seguro-prod:southamerica-east1:vecino-seguro-prod";
const CLOUD_SQL = `postgresql://vecino:clave-de-prueba@/vecino?host=/cloudsql/${CONEXION}`;

describe("DATABASE_URL por el socket de Cloud SQL", () => {
  it("migrar y sembrar la aceptan: no es la direccion agrupada de Neon", () => {
    expect(() => exigirConexionDirecta(CLOUD_SQL)).not.toThrow();
  });

  it("pg toma el socket como host y conserva base, usuario y clave", () => {
    const cliente = new pg.Client({ connectionString: CLOUD_SQL });
    expect(cliente.host).toBe(`/cloudsql/${CONEXION}`);
    expect(cliente.database).toBe("vecino");
    expect(cliente.user).toBe("vecino");
    expect(cliente.password).toBe("clave-de-prueba");
    expect(cliente.port).toBe(5432);
    // Por el socket no se negocia TLS: el conector de Cloud SQL ya cifra el tramo hasta la base.
    expect(cliente.ssl).toBe(false);
  });

  it("el pool arma sus clientes con la misma direccion", () => {
    const pool = new pg.Pool({ connectionString: CLOUD_SQL, max: 1 });
    expect(pool.options.connectionString).toBe(CLOUD_SQL);
    void pool.end();
  });

  it("la direccion agrupada de Neon se sigue rechazando", () => {
    expect(() =>
      exigirConexionDirecta("postgresql://u:p@ep-algo-123-pooler.sa-east-1.aws.neon.tech/barrio?sslmode=require"),
    ).toThrow(/-pooler/);
  });
});
