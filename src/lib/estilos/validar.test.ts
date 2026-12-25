import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ESTILOS_INCLUIDOS, estiloPorDefecto, estiloPorId } from "./catalogo";
import { mezclar, razonContraste } from "./contraste";
import { COLORES_CATEGORIA, coloresDeCategoria, EMERGENCIA, EXITO } from "./fijos";
import { TOKENS_COLOR } from "./tipos";
import {
  MINIMO_CONTRASTE,
  PARES_CONTRASTE,
  coloresDelPar,
  evaluarContraste,
  problemaDeTexto,
  validarEstilo,
} from "./validar";
import { NOMBRES_DE_VARIABLES, variablesCompletas, variablesFijas } from "./variables";

const crudos = JSON.parse(
  readFileSync(join(process.cwd(), "src/data/estilos.json"), "utf8"),
) as Record<string, unknown>[];
const noche = crudos.find((e) => e.id === "noche")!;

function conColor(base: Record<string, unknown>, token: string, hex: string) {
  return { ...base, colores: { ...(base.colores as object), [token]: hex } };
}

describe("contraste", () => {
  it("negro sobre blanco da 21 y un color contra sí mismo da 1", () => {
    expect(razonContraste("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(razonContraste("#336699", "#336699")).toBeCloseTo(1, 5);
  });

  it("mezclar al 0 % deja el fondo y al 100 % el frente", () => {
    expect(mezclar("#ff0000", "#000000", 0)).toBe("#000000");
    expect(mezclar("#ff0000", "#000000", 1)).toBe("#ff0000");
    expect(mezclar("#ffffff", "#000000", 0.2)).toBe("#333333");
  });
});

describe("los cinco estilos incluidos", () => {
  it("los cinco pasan el validador, en el orden pedido", () => {
    expect(ESTILOS_INCLUIDOS.map((e) => e.id)).toEqual([
      "noche",
      "dia",
      "asfalto",
      "alto-contraste",
      "barrio",
    ]);
    for (const e of crudos) expect(validarEstilo(e).ok, String(e.id)).toBe(true);
  });

  it("evalúan los 31 pares de la app, todos con el mínimo de su nivel", () => {
    expect(PARES_CONTRASTE).toHaveLength(31);
    for (const e of ESTILOS_INCLUIDOS) {
      const minimo = e.contraste === "alto" ? 7 : 4.5;
      for (const r of evaluarContraste(e.colores, e.contraste)) {
        expect(r.razon, `${e.id} ${r.par.texto}`).toBeGreaterThanOrEqual(minimo);
      }
    }
  });

  it("los números anunciados al equipo salen del cálculo (peor par de cada estilo)", () => {
    const peor = (id: string) =>
      Math.min(...evaluarContraste(estiloPorId(id)!.colores, "normal").map((r) => r.razon));
    expect(peor("noche")).toBeGreaterThanOrEqual(4.74);
    expect(peor("dia")).toBeGreaterThanOrEqual(4.5);
    expect(peor("asfalto")).toBeGreaterThanOrEqual(4.53);
    expect(peor("barrio")).toBeGreaterThanOrEqual(4.86);
    expect(peor("alto-contraste")).toBeGreaterThanOrEqual(7.69);
  });

  it("Alto contraste exige 7:1 y los demás 4.5:1", () => {
    expect(estiloPorId("alto-contraste")?.contraste).toBe("alto");
    expect(estiloPorId("noche")?.contraste).toBe("normal");
  });

  it("Asfalto es el estilo por defecto", () => {
    expect(estiloPorDefecto().id).toBe("asfalto");
  });

  it("el borde es visible contra el fondo en cada estilo (el borde no es texto, pero separa tarjetas)", () => {
    for (const e of ESTILOS_INCLUIDOS) {
      expect(razonContraste(e.colores.borde, e.colores.fondo), e.id).toBeGreaterThan(1.1);
    }
  });
});

describe("el validador rechaza", () => {
  it("un color que no es hex estricto (mayúsculas, 3 dígitos, nombres, funciones, url)", () => {
    for (const malo of [
      "#FFFFFF",
      "#fff",
      "red",
      "rgb(0,0,0)",
      "url(x)",
      "#12345g",
      " #ffffff",
      "#ffffffff",
    ]) {
      const r = validarEstilo(conColor(noche, "marca", malo));
      expect(r.ok, malo).toBe(false);
    }
  });

  it("una clave desconocida: un estilo no puede traer CSS, HTML ni scripts", () => {
    for (const extra of [
      { css: "body{display:none}" },
      { html: "<b>x</b>" },
      { script: "alert(1)" },
      { enlace: "https://x.com" },
    ]) {
      expect(validarEstilo({ ...noche, ...extra }).ok).toBe(false);
    }
    const r = validarEstilo({
      ...noche,
      colores: { ...(noche.colores as object), emergencia: "#ff0000" },
    });
    expect(r.ok).toBe(false);
  });

  it("un mapa base fuera de la lista cerrada, sobre todo una URL", () => {
    for (const mapa of ["https://evil.example/style.json", "carto-dark", "", 3]) {
      expect(validarEstilo({ ...noche, mapaBase: mapa }).ok, String(mapa)).toBe(false);
    }
  });

  it("falta un color, valores que no son texto o una entrada que no es objeto", () => {
    const sinMarca: Record<string, string> = { ...(noche.colores as Record<string, string>) };
    delete sinMarca.marca;
    expect(validarEstilo({ ...noche, colores: sinMarca }).ok).toBe(false);
    for (const x of [null, undefined, "noche", 3, [], [noche]])
      expect(validarEstilo(x).ok).toBe(false);
  });

  it("un par que no llega al contraste, con el motivo en palabras simples", () => {
    const r = validarEstilo(conColor(noche, "suave", "#303844"));
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.errores[0]?.campo).toBe("colores.suave");
      expect(r.errores[0]?.mensaje).toMatch(/el texto de apoyo sobre/i);
      expect(r.errores[0]?.mensaje).toMatch(/hace falta 4\.5/);
    }
  });

  it("un fondo teñido: el color de alerta puede leerse sobre el fondo y no sobre su tinte /20", () => {
    // Rojo oscuro: sobre el fondo casi negro da poco; el caso interesante es el tinte.
    const e = ESTILOS_INCLUIDOS.find((x) => x.id === "dia")!;
    const casiBorde = {
      ...crudos.find((c) => c.id === "dia")!,
      colores: { ...e.colores, alerta: "#c23b33" },
    };
    const r = validarEstilo(casiBorde);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errores.some((x) => x.mensaje.includes("fondo suave"))).toBe(true);
  });

  it("Alto contraste con un par entre 4.5 y 7 no pasa", () => {
    const alto = crudos.find((c) => c.id === "alto-contraste")!;
    const r = validarEstilo(conColor(alto, "tenue", "#8a8a8a"));
    expect(r.ok).toBe(false);
  });

  it("el mismo estilo con contraste normal sí admite 4.5", () => {
    const e = { ...conColor(noche, "tenue", "#8995a4") };
    expect(validarEstilo(e).ok).toBe(true);
  });
});

describe("nombre y autor", () => {
  it("rechazan enlaces, teléfonos y palabras que suenan a autoridad", () => {
    const malos = [
      "Policía Segura",
      "Serenazgo Oficial",
      "Municipalidad Plus",
      "PNP Estilo",
      "Estilo Oficial",
      "mira www.x.pe",
      "https://x.pe",
      "x.com/estilo",
      "Llama al 105 ya",
      "Estilo 987654321",
      "<b>negrita</b>",
      "a",
      "   ",
      " con espacios ",
      "demasiado largo ".repeat(4),
    ];
    for (const m of malos) expect(problemaDeTexto(m, 2, 24), m).not.toBeNull();
  });

  it("aceptan nombres normales con tildes y guiones", () => {
    for (const ok of ["Barrio", "Día", "Alto contraste", "Mi noche-2", "Ñandú"]) {
      expect(problemaDeTexto(ok, 2, 24), ok).toBeNull();
    }
  });

  it("también se aplican al validar un estilo completo", () => {
    expect(validarEstilo({ ...noche, nombre: "Serenazgo" }).ok).toBe(false);
    expect(validarEstilo({ ...noche, autor: "oficial@x.pe" }).ok).toBe(false);
  });
});

describe("lo que ningún estilo puede cambiar", () => {
  it("el botón de emergencia es #b3261e con texto blanco y llega a 4.5:1", () => {
    expect(EMERGENCIA.fondo).toBe("#b3261e");
    expect(EMERGENCIA.texto).toBe("#ffffff");
    expect(razonContraste(EMERGENCIA.texto, EMERGENCIA.fondo)).toBeGreaterThanOrEqual(4.5);
  });

  it("el borde de emergencia separa el rojo de cualquier fondo de su esquema (3:1)", () => {
    for (const e of ESTILOS_INCLUIDOS) {
      const borde = variablesFijas(e.esquema)["--color-borde-emergencia"]!;
      for (const fondo of [e.colores.fondo, e.colores.superficie, e.colores.superficieAlta]) {
        expect(razonContraste(borde, fondo), `${e.id} ${fondo}`).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it("las variables de emergencia y categoría salen del sistema, no del estilo", () => {
    const [a, b] = [ESTILOS_INCLUIDOS[0]!, ESTILOS_INCLUIDOS[2]!];
    for (const clave of ["--color-emergencia", "--color-sobre-emergencia"]) {
      expect(variablesCompletas(a)[clave]).toBe(variablesCompletas(b)[clave]);
    }
  });

  it("el verde de «hecho» es fijo por esquema: un estilo propio no lo cambia (ADR-125)", () => {
    expect(EXITO.oscuro.color).toBe("#34d399");
    expect(EXITO.claro.color).toBe("#166854");
    for (const e of ESTILOS_INCLUIDOS) {
      const propio = { ...e, id: "propio-abc123", colores: { ...e.colores, marca: "#ff00ff", sobreMarca: "#000000" } };
      const vars = variablesCompletas(propio);
      expect(vars["--color-exito"]).toBe(EXITO[e.esquema].color);
      expect(vars["--color-sobre-exito"]).toBe(EXITO[e.esquema].sobre);
      // Tampoco lo acepta el script de arranque ni es un color que un estilo pueda traer.
      expect(NOMBRES_DE_VARIABLES).not.toContain("--color-exito");
      expect(validarEstilo({ ...e, colores: { ...e.colores, exito: "#ff00ff" } }).ok).toBe(false);
    }
  });

  it("el verde de «hecho» se lee sobre cada fondo y sobre los tintes que usa la app", () => {
    for (const e of ESTILOS_INCLUIDOS) {
      const { color, sobre } = EXITO[e.esquema];
      const minimo = MINIMO_CONTRASTE[e.contraste];
      const lee = (texto: string, fondo: string, que: string) =>
        expect(razonContraste(texto, fondo), `${e.id} ${que}`).toBeGreaterThanOrEqual(minimo);
      for (const f of ["fondo", "superficie", "superficieAlta"] as const) {
        const fondo = e.colores[f];
        lee(color, fondo, f);
        lee(mezclar(color, fondo, 0.9), fondo, `${f}, texto al 90 %`);
        // 10 %: avisos, etiquetas y cabecera; 12 %: «corroboran».
        for (const alfa of [0.1, 0.12]) lee(color, mezclar(color, fondo, alfa), `${f}, tinte ${alfa}`);
      }
      // «Gracias» va dentro de la alarma de sismo, que lleva el tinte de alerta.
      lee(color, mezclar(e.colores.alerta, e.colores.fondo, 0.1), "sobre el tinte de alerta");
      expect(razonContraste(sobre, color), `${e.id} icono sobre el verde`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("los colores de categoría se leen en todos los fondos de su esquema, también con su tinte /12", () => {
    for (const e of ESTILOS_INCLUIDOS) {
      for (const color of Object.values(coloresDeCategoria(e))) {
        for (const fondo of [e.colores.fondo, e.colores.superficie, e.colores.superficieAlta]) {
          expect(razonContraste(color, fondo), `${e.id} ${color}/${fondo}`).toBeGreaterThanOrEqual(
            4.5,
          );
          expect(
            razonContraste(color, mezclar(color, fondo, 0.12)),
            `${e.id} tinte ${color}`,
          ).toBeGreaterThanOrEqual(4.5);
        }
      }
    }
  });

  it("en Alto contraste las categorías llegan a 7:1 también sobre su tinte atenuado", () => {
    const alto = estiloPorId("alto-contraste")!;
    const factor = Number(variablesCompletas(alto)["--factor-tinte"]);
    expect(factor).toBeLessThan(1);
    for (const color of Object.values(coloresDeCategoria(alto))) {
      for (const fondo of [
        alto.colores.fondo,
        alto.colores.superficie,
        alto.colores.superficieAlta,
      ]) {
        // Tintes con texto encima: 7 % (fondo de la categoría elegida), 12 % (fichas y
        // tarjetas) y 14 % (vista previa). El 33 % es solo un borde, no lleva texto.
        for (const pct of [7, 12, 14]) {
          const tinte = mezclar(color, fondo, (pct / 100) * factor);
          expect(razonContraste(color, tinte), `${color}/${fondo} ${pct}`).toBeGreaterThanOrEqual(
            7,
          );
        }
      }
    }
    for (const e of ESTILOS_INCLUIDOS.filter((x) => x.contraste === "normal")) {
      expect(variablesCompletas(e)["--factor-tinte"]).toBe("1");
    }
  });

  it("las tres categorías se distinguen entre sí en cada esquema", () => {
    for (const esquema of ["claro", "oscuro"] as const) {
      expect(new Set(Object.values(COLORES_CATEGORIA[esquema])).size).toBe(3);
    }
  });

  it("en los tres estilos oscuros, cada categoría se distingue de las otras y del ámbar de marca (ADR-129)", () => {
    // Distancia en OKLab: 0,02 apenas se nota; se pide cuatro veces eso.
    const lineal = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    const oklab = (hex: string) => {
      const [r, g, b] = [1, 3, 5].map((i) => lineal(parseInt(hex.slice(i, i + 2), 16) / 255)) as [number, number, number];
      const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
      const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
      const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
      return [
        0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
        1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
        0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
      ] as const;
    };
    const oscuros = ESTILOS_INCLUIDOS.filter((e) => e.esquema === "oscuro");
    expect(oscuros).toHaveLength(3);
    for (const e of oscuros) {
      const colores = [...Object.values(coloresDeCategoria(e)), e.colores.marca];
      colores.forEach((a, i) =>
        colores.slice(i + 1).forEach((b) => {
          const [x, y] = [oklab(a), oklab(b)];
          expect(Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]), `${e.id}: ${a} y ${b}`).toBeGreaterThanOrEqual(0.08);
        }),
      );
    }
  });

  it("solo Alto contraste oscuro cambia una categoría, y globals.css dice lo mismo", () => {
    const normal = variablesFijas("oscuro");
    const alto = variablesCompletas(estiloPorId("alto-contraste")!);
    expect(Object.keys(normal).filter((k) => normal[k] !== alto[k])).toEqual(["--color-cat-infraestructura"]);
    expect(variablesFijas("claro", "alto")).toEqual(variablesFijas("claro"));
    const css = readFileSync(join(process.cwd(), "src/app/globals.css"), "utf8");
    const regla = /:root\[data-contraste="alto"\]:not\(\[data-esquema="claro"\]\) \{([^}]*)\}/.exec(css)![1]!;
    expect(regla.trim()).toBe(`--color-cat-infraestructura: ${alto["--color-cat-infraestructura"]};`);
  });

  it("globals.css tiene los mismos valores fijos que fijos.ts (los esquemas oscuro y claro)", () => {
    const css = readFileSync(join(process.cwd(), "src/app/globals.css"), "utf8");
    const oscuro = variablesFijas("oscuro");
    const claro = variablesFijas("claro");
    const valorEn = (bloque: string, nombre: string) =>
      new RegExp(`${nombre}:\\s*(#[0-9a-f]{6})`, "i").exec(bloque)?.[1]?.toLowerCase();
    const theme = css.slice(css.indexOf("@theme"), css.indexOf(":root {"));
    const bloqueClaro = css.slice(css.indexOf(':root[data-esquema="claro"]'));
    for (const [n, v] of Object.entries(oscuro)) expect(valorEn(theme, n), n).toBe(v);
    for (const n of [
      "--color-borde-emergencia",
      "--color-exito",
      "--color-sobre-exito",
      "--color-cat-actividad",
      "--color-cat-infraestructura",
      "--color-cat-sismo",
    ]) {
      expect(valorEn(bloqueClaro, n), n).toBe(claro[n]);
    }
  });

  it("Asfalto es exactamente lo que dice @theme en globals.css", () => {
    const css = readFileSync(join(process.cwd(), "src/app/globals.css"), "utf8");
    const n = estiloPorId("asfalto")!;
    const vars = variablesCompletas(n);
    for (const [nombre, valor] of Object.entries(vars)) {
      if (!nombre.startsWith("--color-")) continue;
      expect(new RegExp(`${nombre}:\\s*${valor}`, "i").test(css), nombre).toBe(true);
    }
  });

  it("lo que se pinta antes de cargar nada usa el fondo del estilo de fábrica", () => {
    const { fondo } = estiloPorDefecto().colores;
    const leer = (ruta: string) => readFileSync(join(process.cwd(), ruta), "utf8");
    expect(leer("src/app/layout.tsx")).toContain(`themeColor: "${fondo}"`);
    expect(leer("src/app/manifest.ts")).toContain(`background_color: "${fondo}"`);
    expect(leer("src/app/manifest.ts")).toContain(`theme_color: "${fondo}"`);
    expect(leer("src/app/global-error.tsx")).toContain(`background: "${fondo}"`);
    const twa = JSON.parse(leer("android/twa-manifest.json")) as Record<string, unknown>;
    const colores = Object.entries(twa).filter(([clave]) => /color/i.test(clave));
    expect(colores).toHaveLength(7);
    for (const [clave, valor] of colores) expect(valor, clave).toBe(fondo);
  });
});

describe("variables de estilo", () => {
  it("cada token tiene su variable y cada radio define las cuatro medidas", () => {
    for (const e of ESTILOS_INCLUIDOS) {
      const v = variablesCompletas(e);
      for (const t of TOKENS_COLOR) {
        const variable = "--color-" + t.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase());
        expect(v[variable], `${e.id} ${variable}`).toBe(e.colores[t]);
      }
      for (const r of ["--radius-lg", "--radius-xl", "--radius-2xl", "--radius-tarjeta"]) {
        expect(v[r], `${e.id} ${r}`).toMatch(/^\d(\.\d+)?rem$/);
      }
    }
  });

  it("coloresDelPar de un tinte mezcla el color sobre el fondo indicado", () => {
    const e = estiloPorId("noche")!;
    const par = PARES_CONTRASTE.find(
      (p) => p.tipo === "tinte" && p.texto === "alerta" && p.sobre === "fondo",
    )!;
    expect(coloresDelPar(par, e.colores).fondo).toBe(
      mezclar(e.colores.alerta, e.colores.fondo, 0.2),
    );
  });
});
