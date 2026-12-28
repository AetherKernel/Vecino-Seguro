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

const fila = (codigo: string, nombre: string, distrito: string, lat: number | "", lon: number | "") =>
  [
    "PRIVADO", codigo, nombre, "HOSPITALES O CLINICAS DE ATENCION GENERAL",
    "ESTABLECIMIENTO DE SALUD CON INTERNAMIENTO", "LIMA", "LIMA", distrito, "CALLE 1", "II-1",
    "2074700", "24 HORAS", "ACTIVO", lat, lon,
  ].join(";");

const nodo = (type: string, id: number, name: string, lat: number, lon: number) => ({
  type, id, lat, lon, tags: { name, amenity: "hospital", emergency: "yes" },
});

const conDatos = (n: ReturnType<typeof nodo>) => ({
  ...n,
  tags: { ...n.tags, opening_hours: "Mo-Fr 08:00-18:00", phone: "4444444" },
});

const conTelefono = (n: ReturnType<typeof nodo>) => ({
  ...n,
  tags: { ...n.tags, phone: "4444444" },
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
      // Sin punto: lo pone OpenStreetMap si el nombre es el mismo y no se repite.
      fila("00000002", "HOSPITAL SAN MARTIN", "ATE", "", ""),
      fila("00000003", "HOSPITAL REPETIDO", "ATE", "", ""),
      fila("00000004", "HOSPITAL QUE NO ESTA EN OSM", "ATE", "", ""),
      fila("00006206", "HOSPITAL NACIONAL DOS DE MAYO", "LIMA", "", ""),
      fila("00006218", "HOSPITAL NAC. DANIEL A. CARRION", "BELLAVISTA", "", ""),
      fila("00009251", "HOSPITAL NACIONAL GUILLERMO ALMENARA", "LA VICTORIA", -12.058273, -77.022538).replace("24 HORAS", "8.00 - 18.00"),
      fila("00007126", "HOSPITAL DE VENTANILLA", "VENTANILLA", -11.872983, -77.125724).replace("2074700", "ACTUALIZAR"),
      // El punto del registro está mal: manda el de la corrección.
      fila("00009090", "CLINICA LIMATAMBO", "SAN JUAN DE LURIGANCHO", -12.0, -77.02),
      // Maneras de escribir 24 horas en el registro, y dos que no lo son.
      ...["0:00 - 24:00", "LUN-DOM: 00:00-23:59", "24.00 HORAS", "24", "8:00 - 24:00", "10:00 - 23:59"].map((horario, i) =>
        fila(`0000010${i}`, `HOSPITAL HORARIO ${"ABCDEF"[i]}`, "ATE", -12.2 - i / 100, -76.9).replace("24 HORAS", horario),
      ),
      fila("00008266", "CENTRO MEDICO NAVAL", "BELLAVISTA", -12.06179, -77.090137),
      // Sin camas y de categoría I-3: solo entra el que está en INCLUIDOS.
      ...[["00008146", "CENTRO DONROSE", -11.886524], ["00000005", "CENTRO SIN CAMAS", -11.9]].map(([codigo, nombre, lat]) =>
        fila(String(codigo), String(nombre), "VENTANILLA", Number(lat), -77.124394)
          .replace("CON INTERNAMIENTO", "SIN INTERNAMIENTO")
          .replace("II-1", "I-3"),
      ),
      fila("00034355", "CLINICA SAN FELIPE - SEDE LA MOLINA", "LA MOLINA", -12.083898, -76.928714),
    ].join("\n"),
  );
  writeFileSync(
    osm,
    JSON.stringify({
      elements: [
        nodo("node", 7844298286, "Centro Odontológico Americano", -12.072708, -76.965038),
        nodo("way", 391950856, "Hospital Augusto B. Leguía", -12.035178, -77.033827),
        // Dos de Mayo y Carrión: OpenStreetMap da el centro del edificio; la corrección pone la entrada,
        // a 92 y 127 m. Tienen que seguir unidas a su ficha de RENIPRESS.
        conTelefono(nodo("way", 122554771, "Hospital Nacional Dos de Mayo", -12.055883, -77.015414)),
        nodo("way", 777346012, "Hospital Nacional Daniel Alcides Carrión", -12.063268, -77.124118),
        // Solo en OpenStreetMap y sin emergencia confirmada: se quitan por id, aunque cambien de nombre.
        nodo("way", 391908588, "Hospital Francisco Pizarro", -12.037009, -77.035138),
        nodo("way", 428111371, "Hospital de Rehabilitación", -12.063255, -77.133631),
        // Hay otra Limatambo (San Isidro): esta lleva la sede en el nombre.
        nodo("way", 437364307, "Clínica Limatambo", -11.98641, -77.008074),
        conTelefono(nodo("way", 433817288, "Hospital Centro Médico Naval", -12.058758, -77.089862)),
        // OpenStreetMap trae horario y teléfono: no deben rellenar lo que se dejó vacío a propósito.
        conDatos(nodo("way", 10, "Hospital Guillermo Almenara", -12.058273, -77.022538)),
        conDatos(nodo("way", 11, "Hospital de Ventanilla", -11.872983, -77.125724)),
        nodo("node", 1, "Hospital San Martín", -12.03, -76.95),
        nodo("node", 2, "Hospital Repetido", -12.01, -76.9),
        nodo("node", 3, "Hospital Repetido", -12.02, -76.89),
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
  const { establecimientos } = generar();

  it("al regenerar no vuelven las fichas quitadas ni el Leguia repetido", () => {
    const ids = establecimientos.map((h) => h.id);
    expect(ids).not.toContain("renipress-00027929");
    expect(ids).not.toContain("renipress-00099999");
    expect(ids).not.toContain("renipress-00034335");
    expect(ids).not.toContain("osm-node-7844298286");
    expect(ids).not.toContain("osm-way-391950856");
    expect(establecimientos.find((h) => h.id === "renipress-00016094")).toMatchObject({
      lat: -12.035178,
      lon: -77.033827,
      fuentes: ["renipress", "osm"],
    });
  });

  it("Almenara se queda sin horario y Ventanilla sin teléfono", () => {
    const de = (id: string) => establecimientos.find((h) => h.id === `renipress-${id}`);
    expect(de("00009251")).toMatchObject({ horario: null, horario24h: null, fuentes: ["renipress", "osm"] });
    expect(de("00007126")).toMatchObject({ telefono: null, horario24h: true, fuentes: ["renipress", "osm"] });
  });

  it("una fila de RENIPRESS sin punto conserva sus datos y toma el de OpenStreetMap", () => {
    expect(establecimientos.find((h) => h.id === "renipress-00000002")).toMatchObject({
      nombre: "Hospital San Martín",
      distrito: "Ate",
      telefono: "2074700",
      horario24h: true,
      lat: -12.03,
      lon: -76.95,
      fuentes: ["renipress", "osm"],
    });
    const dosDeMayo = establecimientos.filter((h) => /dos de mayo/i.test(h.nombre));
    expect(dosDeMayo).toHaveLength(1);
    expect(dosDeMayo[0]).toMatchObject({ id: "renipress-00006206", horario24h: true });
  });

  it("Almenara queda sin horario aunque RENIPRESS y OpenStreetMap traigan uno parcial", () => {
    expect(establecimientos.find((h) => h.id === "renipress-00009251")).toMatchObject({
      horario: null,
      horario24h: null,
      telefono: "01-5136830",
      fuentes: ["renipress", "osm"],
    });
  });

  it("un teléfono quitado no vuelve desde OpenStreetMap, y el Centro Médico Naval no se repite", () => {
    expect(establecimientos.find((h) => h.id === "renipress-00006206")!.telefono).toBeNull();
    const naval = establecimientos.filter((h) => /m[eé]dico naval/i.test(h.nombre));
    expect(naval.map((h) => [h.id, h.telefono])).toEqual([["renipress-00008266", null]]);
  });

  it("los puntos movidos a la entrada sobreviven al regenerar y no separan a Dos de Mayo ni a Carrión", () => {
    for (const [patron, id, lat, lon] of [
      [/dos de mayo/i, "renipress-00006206", -12.05655, -77.014911],
      [/carri[oó]n/i, "renipress-00006218", -12.06285, -77.123034],
    ] as const) {
      const fichas = establecimientos.filter((h) => patron.test(h.nombre));
      expect(fichas).toHaveLength(1);
      expect(fichas[0]).toMatchObject({ id, lat, lon, fuentes: ["renipress", "osm"] });
    }
  });

  it("las fichas sin emergencia confirmada no vuelven aunque OpenStreetMap les cambie el nombre", () => {
    const ids = establecimientos.map((h) => h.id);
    expect(ids).not.toContain("osm-way-391908588");
    expect(ids).not.toContain("osm-way-428111371");
    expect(establecimientos.find((h) => h.id === "renipress-00009090")).toMatchObject({
      nombre: "Clínica Limatambo San Juan de Lurigancho",
      lat: -11.98641,
      lon: -77.008074,
    });
  });

  it("reconoce las 24 horas como las escribe el registro, y no un horario que solo termina a esa hora", () => {
    const de = (i: number) => establecimientos.find((h) => h.id === `renipress-0000010${i}`)?.horario24h;
    expect([0, 1, 2, 3, 4, 5].map(de)).toEqual([true, true, true, true, false, false]);
  });

  it("un centro sin camas entra solo si se revisó, y San Felipe de La Molina no vuelve", () => {
    const ids = establecimientos.map((h) => h.id);
    expect(ids).not.toContain("renipress-00000005");
    expect(ids).not.toContain("renipress-00034355");
    expect(establecimientos.find((h) => h.id === "renipress-00008146")).toMatchObject({
      nombre: "Centro de Atención Primaria Hna. María Donrose",
      clasificacion: "Hospitales o Clínicas de Atención General",
      telefono: null,
    });
  });

  it("si el nombre se repite o no esta en OpenStreetMap, no adivina el punto", () => {
    const ids = establecimientos.map((h) => h.id);
    expect(ids).not.toContain("renipress-00000003");
    expect(ids).not.toContain("renipress-00000004");
    expect(ids).toContain("osm-node-2");
    expect(ids).toContain("osm-node-3");
    for (const h of establecimientos) {
      expect(typeof h.lat).toBe("number");
      expect(typeof h.lon).toBe("number");
    }
  });
});
