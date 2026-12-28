import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { posicionesParaMapa } from "@/lib/geo";
import type { Reporte } from "@/lib/tipos";
import { avisosDeEsquina, claveDeEsquina, esquinaComun, textoDeEsquina } from "./esquina";

const leer = (ruta: string) => readFileSync(ruta, "utf8");
/** La manzana de prueba de la revisión del Mapa. */
const manzana = { lat: -12.121, lng: -77.03 };
const aviso = (id: string, creadoEn: number, coordenada = manzana) => ({ id, creadoEn, coordenada }) as Reporte;
const tres = [aviso("a", 1), aviso("b", 3), aviso("c", 2)];
const lejos = aviso("d", 4, { lat: -12.122, lng: -77.03 });

describe("varios avisos en la misma esquina (mejora 5)", () => {
  it("reconoce el grupo de una sola esquina, y solo ese", () => {
    expect(esquinaComun([...tres, lejos], ["a", "b", "c"])).toBe(claveDeEsquina(manzana));
    // La manzana de al lado ya es otra: ahí acercarse sí los separa.
    expect(esquinaComun([...tres, lejos], ["a", "b", "d"])).toBeNull();
    expect(esquinaComun(tres, ["a"])).toBeNull();
    expect(esquinaComun(tres, [])).toBeNull();
    // Los datos cambiaron mientras el mapa respondía.
    expect(esquinaComun(tres, ["a", "ya-no-esta"])).toBeNull();
  });

  it("los lista del más reciente al más antiguo", () => {
    const clave = claveDeEsquina(manzana);
    expect(avisosDeEsquina([...tres, lejos], clave).map((r) => r.id)).toEqual(["b", "c", "a"]);
    expect(avisosDeEsquina(tres, null)).toEqual([]);
    expect([textoDeEsquina(1), textoDeEsquina(3)]).toEqual(["1 aviso en esta esquina", "3 avisos en esta esquina"]);
  });

  it("sueltos quedan a 28 px o más donde el mapa deja de agrupar, y dentro de lo que abarca el redondeo", () => {
    const mapa = leer("src/components/mapa/mapcn/mapa.tsx");
    const zoom = Number(/clusterMaxZoom: (\d+)/.exec(mapa)?.[1]) + 1;
    const lado = 512 * 2 ** zoom;
    const px = ({ lat, lng }: { lat: number; lng: number }) => ({
      x: (lado * (lng + 180)) / 360,
      y: (lado * (1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI)) / 2,
    });
    for (const n of [2, 3, 5, 9, 12, 20, 28]) {
      const puestos = posicionesParaMapa(
        Array.from({ length: n }, (_, i) => ({ id: String(i).padStart(2, "0"), coordenada: manzana })),
      );
      const puntos = [...puestos.values()].map(px);
      const menor = Math.min(
        ...puntos.flatMap((a, i) => puntos.slice(i + 1).map((b) => Math.hypot(a.x - b.x, a.y - b.y))),
      );
      expect(menor, `${n} avisos`).toBeGreaterThanOrEqual(27.99);
      const c = px(manzana);
      // 80 m son lo que puede haber hasta el lugar real (RADIO_APROXIMADO_M).
      const metrosPorPx = (40_075_016 * Math.cos((manzana.lat * Math.PI) / 180)) / lado;
      const mayor = Math.max(...puntos.map((p) => Math.hypot(p.x - c.x, p.y - c.y))) * metrosPorPx;
      expect(mayor, `${n} avisos`).toBeLessThan(80);
    }
  });

  it("si la pantalla muestra la lista, el mapa no se mueve; en los dos mapas", () => {
    const completo = leer("src/components/mapa/mapcn/mapa.tsx");
    expect(completo).toMatch(/if \(alGrupo\.current\([^\n]*\)\) return;[\s\S]{0,320}mapa\.flyTo/);
    expect(leer("src/components/mapa/MapaLeaflet.tsx")).toContain("if (!onGrupo(vecinos)) onSeleccionar(reporte.id);");
  });

  it("un Escape cierra la lista y no también la ficha del panel", () => {
    const lista = leer("src/components/mapa/ListaDeEsquina.tsx");
    expect(lista).toMatch(/e\.preventDefault\(\);\s*onCerrar\(\);/);
    expect(lista).toContain('document.addEventListener("keydown", alTeclear, true);');
    expect(leer("src/components/reportes/HojaDetalleBajoDemanda.tsx")).toContain('e.key === "Escape" && !e.defaultPrevented');
  });
});
