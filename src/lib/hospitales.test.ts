import { describe, expect, it } from "vitest";
import {
  descripcionParaVecino,
  formatearDistancia,
  HOSPITALES,
  hospitalesCercanos,
  numeroMarcable,
  textoHorario,
  urlComoLlegar,
  type Establecimiento,
} from "./hospitales";

const base = {
  clasificacion: "Hospital",
  institucion: null,
  categoria: null,
  distrito: null,
  direccion: null,
  telefono: null,
  horario: null,
  horario24h: null,
  fuentes: ["osm"],
} satisfies Partial<Establecimiento>;

const lista: Establecimiento[] = [
  { ...base, id: "lejos", nombre: "Lejos", lat: -12.2, lon: -76.9 },
  { ...base, id: "cerca", nombre: "Cerca", lat: -12.047, lon: -77.043 },
  { ...base, id: "medio", nombre: "Medio", lat: -12.07, lon: -77.05 },
];

describe("hospitalesCercanos", () => {
  it("ordena por distancia y respeta el limite", () => {
    const r = hospitalesCercanos({ lat: -12.0464, lng: -77.0428 }, lista, 2);
    expect(r.map((x) => x.establecimiento.id)).toEqual(["cerca", "medio"]);
    expect(r[0]!.distanciaM).toBeLessThan(r[1]!.distanciaM);
  });

  it("con n = 0 no devuelve nada", () => {
    expect(hospitalesCercanos({ lat: -12.05, lng: -77.04 }, lista, 0)).toEqual([]);
  });
});

describe("formatearDistancia", () => {
  it("usa metros por debajo de 1 km y kilometros despues", () => {
    expect(formatearDistancia(4)).toBe("10 m");
    expect(formatearDistancia(847)).toBe("850 m");
    expect(formatearDistancia(2431)).toBe("2.4 km");
  });
});

describe("numeroMarcable", () => {
  it("convierte los formatos del registro y no inventa numeros", () => {
    expect(numeroMarcable("2074700")).toBe("+5112074700");
    expect(numeroMarcable("01-2171818")).toBe("+51" + "12171818");
    expect(numeroMarcable("998714931")).toBe("+51998714931");
    expect(numeroMarcable("+51 1 5748989")).toBe("+5115748989");
    expect(numeroMarcable("4731100 / 3247768 / 3234538")).toBe("+5114731100");
    expect(numeroMarcable("12345")).toBeNull();
    expect(numeroMarcable("")).toBeNull();
    expect(numeroMarcable(null)).toBeNull();
  });
});

describe("textoHorario", () => {
  it("no promete mas que el registro", () => {
    expect(textoHorario({ horario: "24 HORAS", horario24h: true })).toMatch(/24 horas.*registro/);
    expect(textoHorario({ horario: "8:00 - 20:00", horario24h: false })).toContain("8:00 - 20:00");
    expect(textoHorario({ horario: null, horario24h: null })).toMatch(/llama antes/i);
  });
});

describe("urlComoLlegar", () => {
  it("lleva solo el destino", () => {
    expect(urlComoLlegar({ lat: -12.05, lon: -77.1 })).toBe(
      "https://www.google.com/maps/dir/?api=1&destination=-12.05,-77.1",
    );
  });
});

describe("hospitales.json", () => {
  const { establecimientos: todos, fuentes } = HOSPITALES;

  it("tiene fuentes con fecha y licencia a la vista", () => {
    expect(fuentes.map((f) => f.id)).toEqual(["renipress", "osm"]);
    for (const f of fuentes) {
      expect(f.fecha).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(f.url).toMatch(/^https:\/\//);
      expect(f.licencia.length).toBeGreaterThan(0);
    }
  });

  it("cubre Lima y Callao con ids unicos y coordenadas dentro de la zona", () => {
    expect(todos.length).toBeGreaterThan(100);
    expect(new Set(todos.map((h) => h.id)).size).toBe(todos.length);
    for (const h of todos) {
      expect(h.lat).toBeGreaterThan(-12.55);
      expect(h.lat).toBeLessThan(-11.7);
      expect(h.lon).toBeGreaterThan(-77.25);
      expect(h.lon).toBeLessThan(-76.6);
      expect(h.fuentes.length).toBeGreaterThan(0);
      expect(h.nombre.trim()).not.toBe("");
    }
  });

  it("no guarda nombres de personas ni campos fuera del contrato", () => {
    const permitidos = new Set([
      "id",
      "nombre",
      "clasificacion",
      "institucion",
      "categoria",
      "distrito",
      "direccion",
      "telefono",
      "horario",
      "horario24h",
      "lat",
      "lon",
      "fuentes",
    ]);
    for (const h of todos) {
      for (const clave of Object.keys(h)) expect(permitidos.has(clave)).toBe(true);
    }
  });

  it("desde el centro de Lima siempre hay hospitales a menos de 5 km", () => {
    const r = hospitalesCercanos({ lat: -12.0464, lng: -77.0428 });
    expect(r).toHaveLength(5);
    expect(r[0]!.distanciaM).toBeLessThan(5000);
  });
});

describe("descripcionParaVecino", () => {
  const sinDatos = { nombre: "X", clasificacion: "", institucion: null, distrito: null };

  it("dice «Clínica privada · distrito» y «Hospital de EsSalud · distrito», sin siglas", () => {
    expect(
      descripcionParaVecino({
        nombre: "Auna Clínica Delgado",
        clasificacion: "Hospitales o Clinicas de Atencion General",
        institucion: "Privado",
        distrito: "Miraflores",
      }),
    ).toBe("Clínica privada · Miraflores");
    expect(
      descripcionParaVecino({
        nombre: "Hospital Rebagliati",
        clasificacion: "Hospitales o Clinicas de Atencion Especializada",
        institucion: "EsSalud",
        distrito: "Jesús María",
      }),
    ).toBe("Hospital de EsSalud · Jesús María");
    expect(
      descripcionParaVecino({
        nombre: "Ais Hospital Santa Rosa",
        clasificacion: "Hospitales o Clinicas de Atencion General",
        institucion: "MINSA",
        distrito: "Pueblo Libre",
      }),
    ).toBe("Hospital del MINSA · Pueblo Libre");
  });

  it("no deja pasar la clasificación oficial ni el nivel (II-E, III-1) en ningún establecimiento", () => {
    for (const e of HOSPITALES.establecimientos) {
      const texto = descripcionParaVecino(e);
      expect(texto, e.id).not.toMatch(
        /Atencion|Atención|\b(I|II|III)-[0-9E]\b|Centros de|Institutos de/,
      );
      expect(texto.length, e.id).toBeGreaterThan(3);
    }
  });

  it("sin institución ni distrito igual dice qué es", () => {
    expect(descripcionParaVecino(sinDatos)).toBe("Establecimiento de salud");
  });
});
