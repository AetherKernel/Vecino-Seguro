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

/** Si la presión en ese sitio se frenó antes de llegar al mapa. */
function frenada(caja: EventTarget, datos: object, tipo = "mousedown") {
  const e = Object.assign(new Event(tipo, { cancelable: true }), datos);
  caja.dispatchEvent(e);
  return e.defaultPrevented;
}

describe("un doble toque en un punto no corta el vuelo ni acerca el mapa de más (V2-103)", () => {
  afterEach(() => vi.useRealTimers());
  const punto = { clientX: 100, clientY: 100 };

  it("el acercamiento por doble toque se apaga mientras dura y después vuelve", () => {
    vi.useFakeTimers();
    const mapa = mapaFalso();
    const pausa = pausarDobleToque(mapa, new EventTarget());
    pausa.pausar(punto);
    vi.advanceTimersByTime(400);
    expect(mapa.estado.activo).toBe(false);
    vi.advanceTimersByTime(101);
    expect(mapa.estado.activo).toBe(true);
  });

  it("frena la segunda presión solo en ese sitio y solo un momento", () => {
    vi.useFakeTimers();
    const caja = new EventTarget();
    const pausa = pausarDobleToque(mapaFalso(), caja);
    expect(frenada(caja, punto)).toBe(false);
    pausa.pausar(punto);
    expect(frenada(caja, { clientX: 110, clientY: 90 })).toBe(true);
    expect(frenada(caja, { touches: [{ clientX: 110, clientY: 90 }] }, "touchstart")).toBe(true);
    expect(frenada(caja, { touches: [punto, punto] }, "touchstart")).toBe(false);
    expect(frenada(caja, { clientX: 200, clientY: 100 })).toBe(false);
    vi.advanceTimersByTime(501);
    expect(frenada(caja, punto)).toBe(false);
  });

  it("lo usan los dos toques del mapa: el del grupo y el del punto", () => {
    const capa = readFileSync(new URL("../../components/mapa/mapcn/mapa.tsx", import.meta.url), "utf8");
    expect(capa.match(/dobleToque\.pausar\(e\.originalEvent\)/g)).toHaveLength(2);
    expect(capa).toContain("dobleToque.soltar()");
  });
});
