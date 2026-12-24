import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import type { ArchivoHospitales } from "./hospitales";

/**
 * Corre el generador de verdad con un RENIPRESS y un OpenStreetMap de ejemplo que traen los
 * errores ya corregidos: si alguien quita las correcciones del generador, vuelven y esto falla.
 */
const carpeta = mkdtempSync(join(tmpdir(), "hospitales-"));
afterAll(() => rmSync(carpeta, { recursive: true, force: true }));

const COLUMNAS = [
  "INSTITUCION", "COD_IPRESS", "NOMBRE", "CLASIFICACION", "TIPO_ESTABLECIMIENTO", "DEPARTAMENTO",
  "PROVINCIA", "DISTRITO", "DIRECCION", "CATEGORIA", "TELEFONO", "HORARIO", "ESTADO", "NORTE", "ESTE",
];

const fila = (codigo: string, nombre: string, distrito: string, lat: number, lon: number) =>
  [
    "PRIVADO", codigo, nombre, "HOSPITALES O CLINICAS DE ATENCION GENERAL",
    "ESTABLECIMIENTO DE SALUD CON INTERNAMIENTO", "LIMA", "LIMA", distrito, "CALLE 1", "II-1",
    "2074700", "24 HORAS", "ACTIVO", lat, lon,
  ].join(";");

const nodo = (type: string, id: number, name: string, lat: number, lon: number) => ({
  type, id, lat, lon, tags: { name, amenity: "hospital", emergency: "yes" },
});

function generar(): ArchivoHospitales {
  const csv = join(carpeta, "renipress.csv");
  const osm = join(carpeta, "osm.json");
  const salida = join(carpeta, "salida.json");
  writeFileSync(
    csv,
    [
      COLUMNAS.join(";"),
      fila("00000001", "HOSPITAL DE PRUEBA", "LIMA", -12.06, -77.04),
      fila("00027929", "INSTITUTO DE MEDICINA LEGAL", "LIMA", -12.050952, -77.027924),
      fila("00099999", "MORGUE CENTRAL DE LIMA", "LIMA", -12.0512, -77.0279),
      fila("00034335", "CLINICA CAMINO REAL", "SAN ISIDRO", -12.050208, -77.053568),
      fila("00016094", "HOSPITAL PNP AUGUSTO B. LEGUIA", "RIMAC", -12.028172, -77.019353),
    ].join("\n"),
  );
  writeFileSync(
    osm,
    JSON.stringify({
      elements: [
        nodo("node", 7844298286, "Centro Odontológico Americano", -12.072708, -76.965038),
        nodo("way", 391950856, "Hospital Augusto B. Leguía", -12.035178, -77.033827),
      ],
    }),
  );
  execFileSync(process.execPath, [
    join(process.cwd(), "scripts/generar-hospitales.mjs"),
    "--renipress", csv, "--osm", osm, "--salida", salida,
    "--fecha-renipress", "2026-11-30", "--fecha-osm", "2026-12-20",
  ]);
  return JSON.parse(readFileSync(salida, "utf8")) as ArchivoHospitales;
}

describe("generar-hospitales.mjs", () => {
  it("al regenerar no vuelven las fichas quitadas ni el Leguia repetido", () => {
    const { establecimientos } = generar();
    expect(establecimientos.map((h) => h.id).sort()).toEqual([
      "renipress-00000001",
      "renipress-00016094",
    ]);
    expect(establecimientos.find((h) => h.id === "renipress-00016094")).toMatchObject({
      lat: -12.035178,
      lon: -77.033827,
      fuentes: ["renipress", "osm"],
    });
  });
});
