import { afterEach, describe, expect, it, vi } from "vitest";
import { estiloPrecargado } from "./precarga";

const ORIGEN = "https://tiles.ejemplo.test";
const ESTILO = {
  version: 8,
  sources: { base: { type: "vector", url: `${ORIGEN}/planet`, attribution: "© Data from OSM" } },
  layers: [],
};
const TILEJSON = { tiles: [`${ORIGEN}/planet/{z}/{x}/{y}.pbf`], maxzoom: 14 };

function respuesta(cuerpo: unknown) {
  return { ok: true, status: 200, json: async () => cuerpo } as Response;
}

afterEach(() => vi.unstubAllGlobals());

describe("estiloPrecargado", () => {
  it("un fallo no se queda en la caché: «Reintentar» vuelve a precargar (V2-023)", async () => {
    const url = `${ORIGEN}/estilo-fallo-y-reintento.json`;
    let llamadas = 0;
    vi.stubGlobal("fetch", async (pedido: string) => {
      llamadas += 1;
      // El primer intento falla del todo; el segundo responde estilo y TileJSON.
      if (llamadas === 1) throw new Error("sin red");
      return respuesta(pedido === url ? structuredClone(ESTILO) : TILEJSON);
    });

    const primero = await estiloPrecargado(url, ORIGEN);
    expect(primero).toBe(url);

    const segundo = await estiloPrecargado(url, ORIGEN);
    expect(typeof segundo).toBe("object");
    const fuente = (segundo as { sources: Record<string, Record<string, unknown>> }).sources.base!;
    expect(fuente.url).toBeUndefined();
    expect(fuente.tiles).toEqual(TILEJSON.tiles);
  });

  it("lo que salió bien sí se reutiliza: la segunda llamada no vuelve a pedir nada", async () => {
    const url = `${ORIGEN}/estilo-ok.json`;
    const pedir = vi.fn(async (pedido: string) =>
      respuesta(pedido === url ? structuredClone(ESTILO) : TILEJSON),
    );
    vi.stubGlobal("fetch", pedir);

    const a = await estiloPrecargado(url, ORIGEN);
    const veces = pedir.mock.calls.length;
    const b = await estiloPrecargado(url, ORIGEN);
    expect(b).toBe(a);
    expect(pedir.mock.calls.length).toBe(veces);
  });
});
