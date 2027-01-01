import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { repartir, type MapaMedido, type Recuadro } from "./controles";

/** Los filtros como los dibuja la pantalla: la tira y, al lado o debajo, el botón de la fecha. */
function medido(ancho: number, alto: number, rem: number): MapaMedido {
  const margen = 0.75 * rem;
  const chip = Math.max(44, rem + 18);
  const anchoFecha = 26 + 3.8125 * rem;
  const dosFilas = ancho <= 14 * rem;
  const arriba = alto <= 250 && !dosFilas ? 0.5 * rem : margen;
  const tira = { derecha: margen, abajo: alto - arriba - chip, ancho: ancho - 2 * margen, alto: chip };
  return {
    ancho,
    alto,
    rem,
    tira: dosFilas ? tira : { ...tira, derecha: margen + anchoFecha + 0.5 * rem, ancho: tira.ancho - anchoFecha - 0.5 * rem },
    fecha: dosFilas
      ? { derecha: ancho - margen - anchoFecha, abajo: tira.abajo - 0.5 * rem - chip, ancho: anchoFecha, alto: chip }
      : { derecha: margen, abajo: tira.abajo, ancho: anchoFecha, alto: chip },
  };
}

const sePisan = (a: Recuadro, b: Recuadro) =>
  a.derecha < b.derecha + b.ancho && b.derecha < a.derecha + a.ancho && a.abajo < b.abajo + b.alto && b.abajo < a.abajo + a.alto;

/** Qué pisa qué, contando el botón de ubicación. */
function choques(ancho: number, alto: number, rem: number, ligero: boolean) {
  const m = medido(ancho, alto, rem);
  const { zoom, brujula } = repartir(m, ligero);
  const cosas: Record<string, Recuadro> = {
    zoom,
    ...(ligero ? {} : { brujula }),
    tira: m.tira,
    fecha: m.fecha,
    ubicacion: { derecha: 0.75 * rem, abajo: 2.25 * rem, ancho: 44, alto: 44 },
  };
  const nombres = Object.keys(cosas);
  return nombres.flatMap((a, i) => nombres.slice(i + 1).filter((b) => sePisan(cosas[a]!, cosas[b]!)).map((b) => `${a}-${b}`));
}

/** El zoom, en px desde la esquina de arriba a la izquierda. */
function zoomEn(ancho: number, alto: number, rem: number, ligero = false) {
  const { zoom, apilado } = repartir(medido(ancho, alto, rem), ligero);
  return { x: ancho - zoom.derecha - zoom.ancho, y: alto - zoom.abajo - zoom.alto, apilado };
}

describe("repartir: el zoom y la brújula van al primer sitio que no toca nada", () => {
  it("nada se pisa en los mapas de teléfonos, tabletas y escritorio, con la letra de 100 a 200 %", () => {
    for (const rem of [16, 21, 24, 32]) {
      for (const [ancho, alto] of [
        [320, 284], [320, 240], [360, 320], [360, 240], [360, 215], [390, 422], [412, 240], [448, 240], [568, 200],
        [281, 360], [300, 375], [361, 360], [383, 390], [427, 430], [768, 512], [640, 707], [900, 720],
      ] as const) {
        for (const ligero of [false, true]) {
          // El recuadro crece con la letra (V2-087): a 320×568 con letra al 200 % mide 320 px.
          const altoReal = ancho === 320 && alto === 284 && rem === 32 ? 320 : alto;
          expect(choques(ancho, altoReal, rem, ligero), `${ancho}x${altoReal} a ${rem} px, ligero: ${ligero}`).toEqual([]);
        }
      }
    }
  });

  it("en un mapa de 320×215 con letra al 200 % también caben, con el + encima del −", () => {
    expect(choques(320, 215, 32, true)).toEqual([]);
    expect(choques(320, 215, 32, false)).toEqual([]);
    expect(zoomEn(320, 215, 32).apilado).toBe(true);
  });

  it("al lado de la fecha solo si de verdad entra, en los anchos del límite (V2-183)", () => {
    for (const [ancho, alto, rem] of [[330, 240, 32], [344, 240, 32], [346, 240, 32], [352, 240, 32], [320, 215, 28], [360, 215, 28]] as const) {
      for (const ligero of [false, true]) expect(choques(ancho, alto, rem, ligero), `${ancho}x${alto} a ${rem} px`).toEqual([]);
    }
  });

  it("en los tamaños comunes siguen apilados: bajo los filtros, o sobre el botón de ubicación en el ligero", () => {
    expect(zoomEn(360, 320, 16)).toEqual({ x: 302, y: 76, apilado: true });
    expect(zoomEn(360, 320, 16, true)).toEqual({ x: 302, y: 114, apilado: true });
  });

  it("si la columna no cabe, lado a lado sobre el botón de ubicación (V2-022)", () => {
    expect(zoomEn(360, 215, 16)).toEqual({ x: 258, y: 81, apilado: false });
    expect(zoomEn(360, 215, 16, true)).toEqual(zoomEn(360, 215, 16));
  });

  it("con la fecha en una segunda fila van a su lado y, si no caben, sobre el botón de ubicación (ADR-154)", () => {
    const fecha = (m: MapaMedido) => m.alto - m.fecha.abajo - m.fecha.alto;
    expect(zoomEn(360, 320, 32).y).toBe(fecha(medido(360, 320, 32)));
    expect(zoomEn(360, 240, 32)).toEqual({ x: 246, y: 76, apilado: false });
  });

  it("con una fecha corta tampoco baja a la altura de las pastillas (V2-193)", () => {
    const m = medido(320, 240, 32);
    const corta = { ...m, fecha: { ...m.fecha, derecha: m.fecha.derecha + 32, ancho: m.fecha.ancho - 32 } };
    expect(repartir(corta).zoom).toEqual(repartir(m).zoom);
  });

  it("si sobre el zoom cabe una pastilla, va junto al botón de ubicación, debajo de ella", () => {
    expect(zoomEn(281, 360, 32).y).toBe(360 - 76 - 46);
  });

  it("la brújula va al lado del zoom antes que bajo el botón de ubicación, donde se abren los créditos (V2-192)", () => {
    const { zoom, brujula } = repartir(medido(360, 320, 24));
    expect(brujula.abajo).toBe(zoom.abajo);
    expect(brujula.derecha).toBeGreaterThan(zoom.derecha + zoom.ancho);
  });

  it("en un mapa bajo y ancho con letra al 200 % van al lado del botón de ubicación, no sobre los filtros", () => {
    expect(zoomEn(568, 200, 32).y).toBe(200 - 76 - 46);
  });

  it("la brújula tiene sitio reservado: al aparecer no corre el zoom", () => {
    const { zoom, brujula } = repartir(medido(360, 320, 16));
    expect(brujula.derecha).toBe(zoom.derecha);
    expect(brujula.abajo + brujula.alto).toBeLessThan(zoom.abajo);
  });

  it("los dos mapas usan la misma regla con los filtros medidos", () => {
    const leer = (ruta: string) => readFileSync(ruta, "utf8");
    expect(leer("src/components/mapa/MapaLeaflet.tsx")).toContain("observarReparto(contenedor, filtros.current, true,");
    expect(leer("src/components/mapa/mapcn/mapa.tsx")).toContain("observarReparto(mapa.getContainer(), filtros.current, false, setReparto)");
    const css = leer("src/app/globals.css");
    expect(css).toContain("margin-bottom: var(--zoom-abajo, calc(4.5rem + 44px));");
    expect(css).toContain("margin-right: var(--zoom-derecha, 0.75rem);");
    // La raya va entre los dos botones.
    expect(css).toMatch(/\[data-zoom-en-fila\] \.leaflet-control-zoom \{\s*--raya-zoom: 0 1px 0 0;\s*display: flex;/);
    expect(css).toContain("border-width: var(--raya-zoom, 0 0 1px);");
    // Los enlaces de los créditos, subrayados como en el otro mapa.
    expect(css).toMatch(/\.leaflet-control-attribution a \{[^}]*text-decoration: underline;/);
  });
});
