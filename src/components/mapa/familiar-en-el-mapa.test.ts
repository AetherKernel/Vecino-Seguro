import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { FIN_RECIENTE_MS, plazosRecienTerminados, textoPlazoEnElMapa } from "@/lib/circulo-compartir";
import type { ContactoCirculo } from "@/lib/circulo";

const AHORA = 1_800_000_000_000;
const contacto = (cambios: Partial<ContactoCirculo>): ContactoCirculo => ({
  id: "c1",
  nombre: "Ana",
  telefono: "+51 900 000 000",
  relacion: "hermana",
  alias: "Ana",
  compartiendo: true,
  coordenada: null,
  actualizadoEn: AHORA - 120_000,
  radioAvisoM: 300,
  origen: "vinculo",
  comparteHasta: AHORA - 1_000,
  ...cambios,
});
const enLinea = { coordenada: { lat: -12, lng: -77 }, actualizadoEn: AHORA - 5_000, comparteHasta: null };

describe("el Mapa dice por qué se fue el punto de un familiar (VS-69)", () => {
  it("al terminar el plazo, con el punto ya borrado o todavía no", () => {
    expect(plazosRecienTerminados([contacto({})], AHORA)).toEqual(["Ana"]);
    expect(plazosRecienTerminados([contacto({ coordenada: { lat: -12, lng: -77 } })], AHORA)).toEqual(["Ana"]);
  });

  it("durante una hora, como a quien compartía", () => {
    expect(plazosRecienTerminados([contacto({ comparteHasta: AHORA - FIN_RECIENTE_MS + 1 })], AHORA)).toEqual(["Ana"]);
    expect(plazosRecienTerminados([contacto({ comparteHasta: AHORA - FIN_RECIENTE_MS })], AHORA)).toEqual([]);
  });

  it("no lo dice sin saber la hora, con el plazo vigente ni si dejó de compartir", () => {
    expect(plazosRecienTerminados([contacto({})], null)).toEqual([]);
    expect(plazosRecienTerminados([contacto(enLinea)], AHORA)).toEqual([]);
    expect(plazosRecienTerminados([contacto({ compartiendo: false, dejoDeCompartir: true })], AHORA)).toEqual([]);
  });

  it("si se sigue viendo a alguien con ese nombre, calla; y no repite el nombre", () => {
    const otro = contacto({ id: "c2", ...enLinea });
    expect(plazosRecienTerminados([contacto({}), otro], AHORA)).toEqual([]);
    expect(plazosRecienTerminados([contacto({}), contacto({ id: "c3" })], AHORA)).toEqual(["Ana"]);
  });

  it("la frase no dice dónde estaba", () => {
    expect(textoPlazoEnElMapa("Ana")).toBe("Ana dejó de compartir: terminó el tiempo que eligió.");
  });

  const mapa = readFileSync(join(process.cwd(), "src/components/mapa/MapaReportes.tsx"), "utf8");

  it("se anuncia en una caja que está siempre", () => {
    expect(mapa).toMatch(/<div role="status">\s*\{sinPunto\.map\(/);
  });

  it("con un familiar abajo no se dibuja ninguna pastilla sobre el mapa", () => {
    expect(mapa).toContain("nadaAqui && !mirandoFamiliar && !familiarAbajo &&");
    expect(mapa.match(/!mostrarVerTodos && conPastillas && !familiarAbajo &&/g)).toHaveLength(2);
  });
});
