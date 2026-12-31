import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { FIN_RECIENTE_MS, terminadosHacePoco, textoPlazoTerminado, textoTiempoTerminado } from "@/lib/circulo-compartir";
import type { OtorgamientoCirculo } from "@/lib/circulo-vinculos";

const leer = (ruta: string) => readFileSync(join(process.cwd(), ruta), "utf8").replace(/\r\n/g, "\n");
const FIN = new Date(2026, 11, 31, 14, 20).getTime();

describe("al terminar el plazo, las pantallas cambian solas (VS-61)", () => {
  it("el Círculo espera a la hora justa y reparte otra lista: la ficha, el Mapa y los avisos salen de ella", () => {
    const proveedor = leer("src/components/proveedores/CirculoProvider.tsx");
    expect(proveedor).toMatch(
      /proximoVencimiento\(contactos, Date\.now\(\)\);[\s\S]{0,120}setTimeout\(\(\) => setContactos\(\(previos\) => \[\.\.\.previos\]\), Math\.max\(0, hora - Date\.now\(\)\)\);[\s\S]{0,90}\}, \[contactos\]\);/,
    );
    const mapa = leer("src/components/mapa/MapaReportes.tsx");
    expect(mapa).toMatch(/estadoDeContacto\(contacto, ahora\) !== "en_linea"[\s\S]{0,700}\}, \[contactos, reportes\]\);/);
  });

  it("nadie compara el plazo por su cuenta en las pantallas", () => {
    for (const ruta of ["src/components/circulo/PanelCirculo.tsx", "src/components/mapa/MapaReportes.tsx"]) {
      expect(leer(ruta), ruta).not.toMatch(/ahora (>=|<|>|<=) \w+\.comparteHasta/);
    }
  });

  it("quien comparte lo ve a la misma hora, sin esperar los 30 s de la lista", () => {
    expect(leer("src/components/circulo/VincularCirculo.tsx")).toContain(
      "useRedibujarA(Math.min(ahora + 30_000, ...vigentes.map((o) => o.expiraEn ?? Infinity)));",
    );
  });
});

describe("cómo se dice que terminó el tiempo (VS-61)", () => {
  const permiso = (cambio: Partial<OtorgamientoCirculo> = {}): OtorgamientoCirculo => ({
    vinculoId: "v1",
    clave: "k",
    aliasObservador: "vecino-1",
    otorgadoEn: FIN - 15 * 60_000,
    expiraEn: FIN,
    revocadoEn: null,
    ...cambio,
  });

  it("al familiar: que dejó de compartir, a qué hora y que fue el tiempo que eligió", () => {
    expect(textoPlazoTerminado(FIN, FIN + 1)).toBe("Dejó de compartir hoy a las 14:20: terminó el tiempo que eligió");
    expect(textoPlazoTerminado(FIN, FIN + 48 * 60 * 60_000)).toMatch(/^Dejó de compartir el 31 .*a las 14:20: /);
    expect(textoPlazoTerminado(FIN, FIN)).not.toMatch(/señal/);
  });

  it("a quien compartía: la misma hora y con quién", () => {
    expect(textoTiempoTerminado(permiso())).toBe(
      "Terminó el tiempo que elegiste, a las 14:20: ya no compartes tu ubicación con vecino-1.",
    );
  });

  it("se le recuerda una hora, solo si terminó solo y no sigue compartiendo con esa persona", () => {
    const ids = (lista: OtorgamientoCirculo[], ahora = FIN) => terminadosHacePoco(lista, ahora).map((o) => o.vinculoId);
    expect(ids([permiso()], FIN - 1)).toEqual([]);
    expect(ids([permiso()])).toEqual(["v1"]);
    expect(ids([permiso()], FIN + FIN_RECIENTE_MS)).toEqual([]);
    expect(ids([permiso({ revocadoEn: FIN - 5 })])).toEqual([]);
    expect(ids([permiso({ inservible: "revocado" })])).toEqual([]);
    expect(ids([permiso({ expiraEn: null })])).toEqual([]);
    expect(ids([permiso(), permiso({ vinculoId: "v2", expiraEn: null })])).toEqual([]);
  });
});
