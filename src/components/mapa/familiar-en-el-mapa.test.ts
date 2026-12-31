import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { FIN_RECIENTE_MS, clavePlazo, plazosRecienTerminados, textoPlazoEnElMapa } from "@/lib/circulo-compartir";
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
const nombres = (...args: Parameters<typeof plazosRecienTerminados>) => plazosRecienTerminados(...args).map((p) => p.nombre);
const enLinea = { coordenada: { lat: -12, lng: -77 }, actualizadoEn: AHORA - 5_000, comparteHasta: null };

describe("el Mapa dice por qué se fue el punto de un familiar (VS-69)", () => {
  it("al terminar el plazo, con el punto ya borrado o todavía no", () => {
    expect(nombres([contacto({})], AHORA)).toEqual(["Ana"]);
    expect(nombres([contacto({ coordenada: { lat: -12, lng: -77 } })], AHORA)).toEqual(["Ana"]);
  });

  it("durante una hora, como a quien compartía", () => {
    expect(nombres([contacto({ comparteHasta: AHORA - FIN_RECIENTE_MS + 1 })], AHORA)).toEqual(["Ana"]);
    expect(nombres([contacto({ comparteHasta: AHORA - FIN_RECIENTE_MS })], AHORA)).toEqual([]);
  });

  it("no lo dice sin saber la hora, con el plazo vigente ni si dejó de compartir", () => {
    expect(nombres([contacto({})], null)).toEqual([]);
    expect(nombres([contacto(enLinea)], AHORA)).toEqual([]);
    expect(nombres([contacto({ compartiendo: false, dejoDeCompartir: true })], AHORA)).toEqual([]);
  });

  it("si se sigue viendo a alguien con ese nombre, calla; y no repite el nombre", () => {
    const otro = contacto({ id: "c2", ...enLinea });
    expect(nombres([contacto({}), otro], AHORA)).toEqual([]);
    expect(nombres([contacto({}), contacto({ id: "c3" })], AHORA)).toEqual(["Ana"]);
  });

  const ana = contacto({});
  const luis = contacto({ id: "c2", nombre: "Luis" });
  const cerradoAna = new Set([clavePlazo("c1", AHORA - 1_000)]);

  it("cada frase se cierra por separado", () => {
    expect(nombres([ana, luis], AHORA)).toEqual(["Ana", "Luis"]);
    expect(nombres([ana, luis], AHORA, cerradoAna)).toEqual(["Luis"]);
  });

  it("cerrada, vuelve a salir solo si esa persona comparte otra vez y termina", () => {
    expect(nombres([ana], AHORA, cerradoAna)).toEqual([]);
    expect(nombres([contacto({ comparteHasta: AHORA - 500 })], AHORA, cerradoAna)).toEqual(["Ana"]);
  });

  it("dos contactos con el mismo nombre comparten frase y se cierran juntos", () => {
    const dos = [ana, contacto({ id: "c3" })];
    const [frase] = plazosRecienTerminados(dos, AHORA);
    expect(frase?.claves).toHaveLength(2);
    expect(nombres(dos, AHORA, new Set(frase?.claves))).toEqual([]);
  });

  it("la frase no dice dónde estaba", () => {
    expect(textoPlazoEnElMapa("Ana")).toBe("Ana dejó de compartir: terminó el tiempo que eligió.");
  });

  const mapa = readFileSync(join(process.cwd(), "src/components/mapa/MapaReportes.tsx"), "utf8");

  it("se anuncia en una caja que está siempre", () => {
    expect(mapa).toMatch(/<div role="status">\s*\{sinPunto\.map\(/);
  });

  it("la X tiene nombre propio y 44 px, y el foco va a la otra X o al mapa (VS-74)", () => {
    expect(mapa).toContain("aria-label={`Cerrar el aviso de ${nombre}`}");
    expect(mapa).toMatch(/className="toque float-right/);
    expect(mapa).toContain("(otro ?? recuadro.current)?.focus({ preventScroll: true });");
    expect(mapa).toContain("useSinToqueRepetido(plazosCerrados);");
  });

  it("con un familiar abajo no se dibuja ninguna pastilla sobre el mapa", () => {
    expect(mapa).toContain("nadaAqui && !mirandoFamiliar && !familiarAbajo &&");
    expect(mapa.match(/!mostrarVerTodos && conPastillas && !familiarAbajo &&/g)).toHaveLength(2);
  });
});
