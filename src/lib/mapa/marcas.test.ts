import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { htmlDeContacto } from "./contacto";
import { CATEGORIAS } from "@/lib/categorias";
import { ESTILOS_INCLUIDOS } from "@/lib/estilos/catalogo";
import { razonContraste } from "@/lib/estilos/contraste";
import { coloresDeCategoria } from "@/lib/estilos/fijos";
import { paletaMapa } from "./paleta";
import {
  ANCHO_ARO,
  ICONOS_Y,
  imagenDeCategoria,
  imagenDeGrupo,
  LADO_MARCA,
  leerNombreDeGrupo,
  nombreDeGrupo,
  PARTES_ARO,
  PASO_ICONOS,
  RADIO_PUNTO,
  RADIOS_GRUPO,
  SUMAS_DE_GRUPO,
  svgDeCategoria,
} from "./marcas";

const hexEn = (i: ReturnType<typeof imagenDeCategoria>, x: number, y: number) => {
  const p = (Math.floor(y) * i.width + Math.floor(x)) * 4;
  return { hex: "#" + [...i.data.slice(p, p + 3)].map((v) => v.toString(16).padStart(2, "0")).join(""), alfa: i.data[p + 3] };
};

describe("el punto de un aviso en el mapa (ADR-128)", () => {
  it("lleva el color fijo de su categoría en los dos esquemas, y el contorno con el fondo del estilo", () => {
    for (const e of ESTILOS_INCLUIDOS) {
      for (const { id } of CATEGORIAS) {
        const color = coloresDeCategoria(e)[id];
        const i = imagenDeCategoria(id, color, e.colores.fondo, 2);
        const c = LADO_MARCA; // el centro, a densidad 2
        // Cerca del borde inferior del disco no hay dibujo.
        expect(hexEn(i, c, c + (RADIO_PUNTO - 1) * 2), `${e.id} ${id}`).toEqual({ hex: color, alfa: 255 });
        expect(hexEn(i, c, c + (RADIO_PUNTO + 1.2) * 2)).toEqual({ hex: e.colores.fondo, alfa: 255 });
        expect(hexEn(i, 0, 0).alfa).toBe(0);
      }
    }
  });

  it("el icono se ve sobre su color (3:1) y es distinto en cada categoría", () => {
    for (const e of ESTILOS_INCLUIDOS)
      for (const color of Object.values(coloresDeCategoria(e)))
        expect(razonContraste(e.colores.fondo, color), e.id).toBeGreaterThanOrEqual(3);

    // Con el mismo color, solo la forma las separa.
    const dibujos = CATEGORIAS.map(({ id }) => imagenDeCategoria(id, "#ffffff", "#000000", 2));
    for (const [a, b] of [[0, 1], [0, 2], [1, 2]] as const) {
      let distintos = 0;
      for (let p = 0; p < dibujos[a]!.data.length; p += 4)
        if (Math.abs(dibujos[a]!.data[p]! - dibujos[b]!.data[p]!) > 128) distintos++;
      expect(distintos, `${a}/${b}`).toBeGreaterThan(80);
    }
  });

  it("mide lo mismo en px con cualquier densidad de pantalla", () => {
    for (const densidad of [2, 3]) {
      const i = imagenDeCategoria("infraestructura", "#ffffff", "#000000", densidad);
      expect([i.width, i.height, i.data.length]).toEqual([
        LADO_MARCA * densidad,
        LADO_MARCA * densidad,
        (LADO_MARCA * densidad) ** 2 * 4,
      ]);
    }
  });

  it("el mapa de respaldo usa el mismo dibujo, y ninguno de los dos depende solo del color", () => {
    const svgs = CATEGORIAS.map((c) => svgDeCategoria(c.id));
    expect(new Set(svgs).size).toBe(CATEGORIAS.length);
    for (const s of svgs) expect(s).toMatch(/^<svg [^>]*stroke="currentColor"[^>]*aria-hidden="true"><path d="M[^"]+"\/><\/svg>$/);
    const leer = (f: string) => readFileSync(join(process.cwd(), "src/components/mapa", f), "utf8");
    expect(leer("MapaLeaflet.tsx")).toContain("${svgDeCategoria(categoria)}");
    expect(leer("mapcn/mapa.tsx")).toContain('"icon-image": ["concat", imagenDe(""), ["get", "categoria"]]');
  });
});

/** Lo justo de las expresiones de MapLibre para calcular aquí el nombre que pedirá cada grupo. */
function evaluar(e: unknown, p: Record<string, number | string>): number | string | boolean {
  if (!Array.isArray(e)) return e as number | string;
  const [op, ...args] = e;
  const n = (i: number) => evaluar(args[i], p) as number;
  if (op === "get") return p[args[0] as string] ?? 0;
  if (op === "concat") return args.map((a) => String(evaluar(a, p))).join("");
  if (op === "case") return evaluar(args[0], p) ? n(1) : n(2);
  if (op === ">") return n(0) > n(1);
  if (op === "max") return Math.max(n(0), n(1));
  if (op === "round") return Math.round(n(0));
  if (op === "*") return n(0) * n(1);
  if (op === "/") return n(0) / n(1);
  if (op === "+") return args.reduce((t: number, _, i) => t + n(i), 0);
  if (op === "==") return evaluar(args[0], p) === evaluar(args[1], p);
  if (op === "step") {
    const [entrada, primero, ...pasos] = args;
    let valor = primero;
    for (let i = 0; i < pasos.length; i += 2) if ((evaluar(entrada, p) as number) >= (pasos[i] as number)) valor = pasos[i + 1];
    return evaluar(valor, p);
  }
  throw new Error(`operador sin probar: ${String(op)}`);
}

describe("un grupo de avisos dice qué hay dentro (VS-26)", () => {
  const nombre = (c0: number, c1: number, c2: number) =>
    evaluar(nombreDeGrupo(), { c0, c1, c2, point_count: c0 + c1 + c2 }) as string;
  const colores = (e: (typeof ESTILOS_INCLUIDOS)[number]) => ({
    disco: e.colores.superficieAlta,
    contorno: e.colores.fondo,
    texto: e.colores.texto,
    categorias: coloresDeCategoria(e),
  });
  const dibujar = (partes: number[], e = ESTILOS_INCLUIDOS[0]!, radio: number = RADIOS_GRUPO[0]) =>
    imagenDeGrupo({ radio, partes }, colores(e), 2);
  /** El color a mitad del aro, a `grados` de las 12 en el sentido del reloj. */
  const enElAro = (i: ReturnType<typeof imagenDeGrupo>, grados: number, radio: number = RADIOS_GRUPO[0]) => {
    const r = (radio - 1.5 - ANCHO_ARO / 2) * 2;
    const a = (grados * Math.PI) / 180;
    return hexEn(i, i.width / 2 + r * Math.sin(a), i.height / 2 - r * Math.cos(a)).hex;
  };

  it("cuenta cada tipo y nombra la imagen con su reparto", () => {
    const suma = (categoria: string) =>
      Object.values(SUMAS_DE_GRUPO).map(([, por]) => evaluar(por, { categoria }));
    expect(CATEGORIAS.map((c) => suma(c.id))).toEqual([[1, 0, 0], [0, 1, 0], [0, 0, 1]]);
    expect(nombre(4, 4, 4)).toBe("grupo-1-4-4-4");
    expect(nombre(3, 0, 0)).toBe(`grupo-0-${PARTES_ARO}-0-0`);
    // Uno entre cientos también se ve.
    expect(nombre(199, 1, 0)).toBe(`grupo-2-${PARTES_ARO}-1-0`);
    expect(leerNombreDeGrupo(nombre(199, 1, 0))).toEqual({ radio: RADIOS_GRUPO[2], partes: [PARTES_ARO, 1, 0] });
    expect(leerNombreDeGrupo("aviso-infraestructura")).toBeNull();
    expect(leerNombreDeGrupo("grupo-7-1-1-1")).toBeNull();
  });

  it("el grupo más chico ya se toca con 44 px o más", () => {
    expect(2 * RADIOS_GRUPO[0]).toBeGreaterThanOrEqual(44);
    expect(dibujar([1, 0, 0]).width / 2).toBeGreaterThanOrEqual(44);
  });

  it("el aro reparte los colores en proporción, y contrasta 3:1 o más con el mapa en los cinco estilos", () => {
    for (const e of ESTILOS_INCLUIDOS) {
      const c = coloresDeCategoria(e);
      // Mitad actividad, un cuarto infraestructura y un cuarto sismo.
      const i = dibujar([6, 3, 3], e);
      expect([45, 135, 225, 315].map((g) => enElAro(i, g)), e.id).toEqual([
        c.actividad_sospechosa,
        c.actividad_sospechosa,
        c.infraestructura,
        c.sismo_sentido,
      ]);
      // Entre dos arcos queda un corte del color del fondo.
      expect(enElAro(i, 180), e.id).toBe(e.colores.fondo);
      const p = paletaMapa(e);
      for (const color of Object.values(c))
        for (const suelo of [p.fondo, p.agua, p.parque])
          expect(razonContraste(color, suelo), `${e.id} ${color}`).toBeGreaterThanOrEqual(3);
    }
  });

  it("no depende solo del color: debajo del número va el icono de cada tipo presente", () => {
    const e = ESTILOS_INCLUIDOS[0]!;
    const igual = { ...colores(e), categorias: { actividad_sospechosa: "#ffffff", infraestructura: "#ffffff", sismo_sentido: "#ffffff" } };
    const dibujos = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map((partes) =>
      imagenDeGrupo({ radio: RADIOS_GRUPO[0], partes }, igual, 2),
    );
    // Con el mismo color en todo, los grupos de un solo tipo siguen siendo distintos.
    for (const [a, b] of [[0, 1], [0, 2], [1, 2]] as const) {
      expect(dibujos[a]!.data, `${a}/${b}`).not.toEqual(dibujos[b]!.data);
    }
    // Y con tres tipos hay tres dibujos, uno al lado del otro.
    const tres = imagenDeGrupo({ radio: RADIOS_GRUPO[0], partes: [4, 4, 4] }, igual, 2);
    for (const k of [-1, 0, 1]) {
      let tinta = 0;
      for (let y = -5; y <= 5; y++)
        for (let x = -4; x <= 4; x++) {
          const px = hexEn(tres, tres.width / 2 + k * PASO_ICONOS * 2 + x, tres.height / 2 + ICONOS_Y * 2 + y);
          if (px.hex !== e.colores.superficieAlta) tinta++;
        }
      expect(tinta, `icono ${k}`).toBeGreaterThan(8);
    }
  });

  it("los iconos se leen sobre el disco (3:1) en los cinco estilos", () => {
    for (const e of ESTILOS_INCLUIDOS)
      for (const color of Object.values(coloresDeCategoria(e))) {
        const usado = razonContraste(color, e.colores.superficieAlta) >= 3 ? color : e.colores.texto;
        expect(razonContraste(usado, e.colores.superficieAlta), e.id).toBeGreaterThanOrEqual(3);
      }
  });
});

describe("contactos del Círculo en el mapa", () => {
  it("van con el color del texto y, en riesgo, con el de alerta; nunca con el de la marca", () => {
    for (const f of ["MapaLeaflet.tsx", "MapaMapLibre.tsx"]) {
      const s = readFileSync(join(process.cwd(), "src/components/mapa", f), "utf8");
      expect(s, f).toContain("htmlDeContacto(");
      expect(s, f).not.toMatch(/marca\)|\.marca\b/);
    }
    expect(htmlDeContacto("Rosa", false)).toContain("--color-contacto:var(--color-texto)");
    expect(htmlDeContacto("Rosa", true)).toContain("--color-contacto:var(--color-alerta)");
    for (const riesgo of [false, true]) expect(htmlDeContacto("Rosa", riesgo)).not.toContain("color-marca");
    // En `pathOptions` la clase no llega al círculo de Leaflet y el color no sigue al estilo.
    const leaflet = readFileSync(join(process.cwd(), "src/components/mapa/MapaLeaflet.tsx"), "utf8");
    expect(leaflet).not.toMatch(/className: (?:"radio|contacto)/);
    expect(leaflet).toContain('className="radio-precision"');
    const css = readFileSync(join(process.cwd(), "src/app/globals.css"), "utf8");
    expect(css).toMatch(/\.radio-contacto \{\s*stroke: var\(--color-texto\);\s*fill: var\(--color-texto\);/);
  });
});
