import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { pausarDobleToque } from "./doble-toque";

const mapaFalso = () => {
  const estado = { activo: true };
  return {
    estado,
    doubleClickZoom: { disable: () => void (estado.activo = false), enable: () => void (estado.activo = true) },
  };
};

describe("un doble toque en un punto no acerca el mapa por su cuenta (V2-103)", () => {
  afterEach(() => vi.useRealTimers());

  it("se apaga mientras dura el doble toque y después vuelve", () => {
    vi.useFakeTimers();
    const mapa = mapaFalso();
    const pausa = pausarDobleToque(mapa);
    pausa.pausar();
    vi.advanceTimersByTime(400);
    expect(mapa.estado.activo).toBe(false);
    pausa.pausar();
    vi.advanceTimersByTime(400);
    expect(mapa.estado.activo).toBe(false);
    vi.advanceTimersByTime(101);
    expect(mapa.estado.activo).toBe(true);
  });

  it("lo usan los dos toques del mapa: el del grupo y el del punto", () => {
    const capa = readFileSync(new URL("../../components/mapa/mapcn/mapa.tsx", import.meta.url), "utf8");
    expect(capa.match(/dobleToque\.pausar\(\)/g)).toHaveLength(2);
    expect(capa).toContain("dobleToque.soltar()");
  });
});
