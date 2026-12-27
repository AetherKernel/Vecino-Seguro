import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { yaSeVe, ZOOM_SE_VE } from "./camara";
import { pasoDeTecla, recorridoDesde } from "./recorrido";

const leer = (ruta: string) => readFileSync(ruta, "utf8");
const tecla = (key: string, mas = {}) => ({
  key,
  altKey: false,
  ctrlKey: false,
  metaKey: false,
  shiftKey: false,
  defaultPrevented: false,
  ...mas,
});

describe("leer varios avisos seguidos (mejora 12)", () => {
  it("sigue el orden de la lista y se detiene en los extremos", () => {
    const ids = ["a", "b", "c"];
    expect(recorridoDesde(ids, "a")).toEqual({ anterior: null, siguiente: "b", lugar: "1 de 3" });
    expect(recorridoDesde(ids, "b")).toEqual({ anterior: "a", siguiente: "c", lugar: "2 de 3" });
    expect(recorridoDesde(ids, "c")).toEqual({ anterior: "b", siguiente: null, lugar: "3 de 3" });
  });

  it("no se ofrece si no hay otro, si no hay aviso abierto o si no está en la lista", () => {
    expect(recorridoDesde(["a"], "a")).toBeNull();
    expect(recorridoDesde(["a", "b"], null)).toBeNull();
    expect(recorridoDesde(["a", "b"], "oculto")).toBeNull();
  });

  it("solo las flechas de los lados, sin combinar: Alt + izquierda es «Atrás» del navegador", () => {
    expect(pasoDeTecla(tecla("ArrowLeft"))).toBe("anterior");
    expect(pasoDeTecla(tecla("ArrowRight"))).toBe("siguiente");
    expect(pasoDeTecla(tecla("ArrowDown"))).toBeNull();
    expect(pasoDeTecla(tecla("ArrowLeft", { altKey: true }))).toBeNull();
    expect(pasoDeTecla(tecla("ArrowRight", { defaultPrevented: true }))).toBeNull();
  });

  it("un aviso que ya se ve en su cuadra no mueve el mapa", () => {
    const base = {
      punto: { x: 300, y: 400 },
      mapa: { width: 750, height: 900 },
      margen: { arriba: 118, abajo: 36 },
      zoom: 17,
    };
    expect(yaSeVe(base)).toBe(true);
    // De lejos el punto está dentro de un grupo: ahí sí hay que acercarse.
    expect(yaSeVe({ ...base, zoom: ZOOM_SE_VE - 0.1 })).toBe(false);
    expect(yaSeVe({ ...base, zoom: ZOOM_SE_VE, zoomMinimo: ZOOM_SE_VE + 1 })).toBe(false);
    // Debajo de los filtros, de los créditos o en el borde no se ve bien.
    expect(yaSeVe({ ...base, punto: { x: 300, y: 130 } })).toBe(false);
    expect(yaSeVe({ ...base, punto: { x: 300, y: 850 } })).toBe(false);
    expect(yaSeVe({ ...base, punto: { x: 740, y: 400 } })).toBe(false);
  });

  it("«Siguiente» se puede tocar dos veces seguidas, y el toque doble que abrió la ficha no lo activa", () => {
    const guardia = leer("src/components/ui/useSinToqueRepetido.ts");
    expect(guardia).toContain('closest("[data-repetible]")');
    expect(guardia).toContain("boton !== null && boton === botonPrevio.current");
    expect(leer("src/components/reportes/HojaDetalleBajoDemanda.tsx")).toContain('"data-repetible": ""');
  });

  it("los dos mapas dicen qué punto está bajo el ratón, y con el dedo no se apunta", () => {
    for (const m of ["mapcn/mapa.tsx", "MapaLeaflet.tsx"]) {
      expect(leer(`src/components/mapa/${m}`)).toMatch(/[aA]puntar(\.current)?\(null\)/);
    }
    expect(leer("src/components/mapa/MapaReportes.tsx")).toContain('window.matchMedia("(hover: hover)").matches');
  });
});
