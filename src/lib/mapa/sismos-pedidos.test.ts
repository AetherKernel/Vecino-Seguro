import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { guardarMemoriaMapa, leerMemoriaMapa, MAPA_NUEVO, type MemoriaMapa } from "./memoria";
import {
  enVisitaASismos,
  guardarVisita,
  marcarVisita,
  olvidarSismos,
  pedirSismos,
  sismosPedidos,
  visitaAlEntrar,
} from "./sismos-pedidos";

const usado: MemoriaMapa = {
  ...MAPA_NUEVO,
  filtro: "infraestructura",
  filas: { avisos: 20, sismos: 0 },
  desplazamiento: { pagina: 900, panel: 300 },
};
const arriba = { pagina: 0, panel: 0 };
/** Una entrada del historial, con lo que Next guarda en ella. */
function entrada() {
  const historial = { state: { __NA: true } as unknown, replaceState: (e: unknown) => void (historial.state = e) };
  return historial;
}
afterEach(olvidarSismos);

describe("«Último sismo en el Perú» abre el Mapa en los sismos", () => {
  // Va primero: todavía no hubo ninguna visita, como recién recargada la app.
  it("al recargar, la marca sola no abre los sismos", () => {
    const historial = entrada();
    marcarVisita(historial, true);
    expect(visitaAlEntrar(historial.state)).toBeNull();
  });

  it("se pide una vez y no toca lo que el Mapa recuerda (V2-203)", () => {
    guardarMemoriaMapa(usado);
    expect(visitaAlEntrar(null)).toBeNull();
    pedirSismos();
    expect(sismosPedidos()).toBe(true);
    const visita = visitaAlEntrar(null)!;
    expect(enVisitaASismos(usado, visita)).toEqual({ ...usado, lista: "sismos", desplazamiento: arriba });
    expect(leerMemoriaMapa()).toEqual(usado);
    olvidarSismos();
    expect(visitaAlEntrar(null)).toBeNull();
  });

  it("«Atrás» y «Adelante» la retoman donde quedó; la barra abre otra entrada y no", () => {
    const quedo = { filas: { avisos: 20, sismos: 10 }, desplazamiento: { pagina: 443, panel: 0 } };
    const historial = entrada();
    marcarVisita(historial, true);
    guardarVisita(quedo);
    expect(historial.state).toMatchObject({ __NA: true });
    expect(visitaAlEntrar(historial.state)).toEqual(quedo);
    expect(visitaAlEntrar(entrada().state)).toBeNull();
    // Pedida otra vez, empieza arriba aunque quede la de antes.
    pedirSismos();
    expect(visitaAlEntrar(null)).toEqual({ desplazamiento: arriba });
  });

  it("elegir una lista quita la marca", () => {
    const historial = entrada();
    marcarVisita(historial, true);
    marcarVisita(historial, false);
    expect(visitaAlEntrar(historial.state)).toBeNull();
  });

  it("el Mapa no guarda la lista de la visita, y toda elección de lista la termina", () => {
    const mapa = readFileSync("src/components/mapa/MapaReportes.tsx", "utf8").replace(/\s+/g, " ");
    expect(mapa.match(/guardarMemoriaMapa\(/g)).toHaveLength(3);
    expect(mapa).toContain("guardarMemoriaMapa(abre);");
    expect(mapa).toContain("if (enVisita.current) guardarVisita(queda); else guardarMemoriaMapa(queda);");
    expect(mapa).toContain("...(enVisita.current ? {} : { lista })");
    expect(mapa).toContain("enVisita.current = false; setLista(cual);");
    expect(mapa.match(/setLista\(/g)).toHaveLength(2);
    expect(mapa).toContain("onCambio={elegirLista}");
  });
});
