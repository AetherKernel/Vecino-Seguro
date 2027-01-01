import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { guardarMemoriaMapa, leerMemoriaMapa, MAPA_NUEVO, type MemoriaMapa } from "./memoria";
import { enVisitaASismos, loQueSeRecuerda, olvidarSismos, pedirSismos, sismosPedidos } from "./sismos-pedidos";

const usado: MemoriaMapa = {
  ...MAPA_NUEVO,
  filtro: "infraestructura",
  filas: { avisos: 20, sismos: 0 },
  desplazamiento: { pagina: 900, panel: 300 },
};
afterEach(olvidarSismos);

describe("«Último sismo en el Perú» abre el Mapa en los sismos", () => {
  it("se pide una vez y no toca lo que el Mapa recuerda (V2-203)", () => {
    guardarMemoriaMapa(usado);
    expect(sismosPedidos()).toBe(false);
    pedirSismos();
    expect(sismosPedidos()).toBe(true);
    expect(leerMemoriaMapa()).toEqual(usado);
    olvidarSismos();
    expect(sismosPedidos()).toBe(false);
  });

  it("la visita muestra los sismos desde arriba, y el filtro sigue", () => {
    expect(enVisitaASismos(usado)).toEqual({ ...usado, lista: "sismos", desplazamiento: { pagina: 0, panel: 0 } });
  });

  it("al salir se recuerda lo demás; la lista, solo si la persona la eligió", () => {
    const alSalir: MemoriaMapa = {
      ...enVisitaASismos(usado),
      rango: "7d",
      filas: { avisos: 20, sismos: 10 },
      desplazamiento: { pagina: 443, panel: 0 },
    };
    expect({ ...usado, ...loQueSeRecuerda(alSalir, true) }).toEqual({ ...usado, rango: "7d" });
    expect(loQueSeRecuerda(alSalir, false)).toEqual(alSalir);
  });

  it("el Mapa guarda siempre a través de esa regla, y toda elección de lista termina la visita", () => {
    const mapa = readFileSync("src/components/mapa/MapaReportes.tsx", "utf8").replace(/\s+/g, " ");
    expect(mapa.match(/guardarMemoriaMapa\( ?loQueSeRecuerda\(/g)).toHaveLength(2);
    // La única otra es la de abrir, con lo que ya había.
    expect(mapa.match(/guardarMemoriaMapa\(/g)).toHaveLength(3);
    expect(mapa).toContain("guardarMemoriaMapa(abre);");
    expect(mapa).toContain("enVisita.current = false; setLista(cual);");
    expect(mapa.match(/setLista\(/g)).toHaveLength(2);
    expect(mapa).toContain("onCambio={elegirLista}");
  });
});
