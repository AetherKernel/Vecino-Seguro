import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";
import {
  CLAVE_ESTILO,
  borrarSeleccion,
  guardarSeleccion,
  leerSeleccion,
  ponerAlDiaSeleccion,
  seleccionDe,
  seleccionIlegible,
} from "./almacen";
import { ESTILOS_INCLUIDOS, estiloPorId } from "./catalogo";
import { razonContraste } from "./contraste";
import { CLAVE_ESTILOS_PROPIOS, leerEstilosPropios } from "./propios";
import { variablesCompletas } from "./variables";

const guion = readFileSync(join(process.cwd(), "public/aplicar-estilo.js"), "utf8");

function almacenFalso(inicial: Record<string, string> = {}) {
  const datos = new Map(Object.entries(inicial));
  return {
    getItem: (k: string) => datos.get(k) ?? null,
    setItem: (k: string, v: string) => void datos.set(k, v),
    removeItem: (k: string) => void datos.delete(k),
    datos,
  };
}

/** Corre public/aplicar-estilo.js con un documento falso y devuelve lo que escribió. */
function correrGuion(guardado: string | null) {
  const propiedades: Record<string, string> = {};
  const atributos: Record<string, string> = {};
  const meta: Record<string, string> = {};
  const contexto = {
    localStorage: { getItem: () => guardado },
    document: {
      documentElement: {
        style: { setProperty: (k: string, v: string) => (propiedades[k] = v) },
        setAttribute: (k: string, v: string) => (atributos[k] = v),
      },
      querySelector: () => ({ setAttribute: (k: string, v: string) => (meta[k] = v) }),
      addEventListener: () => undefined,
    },
  };
  runInNewContext(guion, contexto);
  return { propiedades, atributos, meta };
}

describe("almacén del estilo elegido", () => {
  it("guarda, lee y borra la selección de un estilo", () => {
    const a = almacenFalso();
    const dia = estiloPorId("dia")!;
    guardarSeleccion(dia, a);
    expect(a.datos.has(CLAVE_ESTILO)).toBe(true);
    expect(leerSeleccion(a)?.id).toBe("dia");
    expect(leerSeleccion(a)?.esquema).toBe("claro");
    borrarSeleccion(a);
    expect(leerSeleccion(a)).toBeNull();
  });

  it("lo ilegible o con otra forma se trata como «no hay nada guardado»", () => {
    for (const malo of [
      "",
      "no es json",
      "null",
      "[]",
      '{"v":2}',
      '{"v":1,"id":3}',
      '{"v":1,"id":"x","esquema":"verde","variables":{}}',
    ]) {
      expect(leerSeleccion(almacenFalso({ [CLAVE_ESTILO]: malo })), malo).toBeNull();
    }
  });

  it("sin almacenamiento disponible no falla", () => {
    expect(() => guardarSeleccion(estiloPorId("noche")!, null)).not.toThrow();
    expect(leerSeleccion(null)).toBeNull();
    expect(() => borrarSeleccion(null)).not.toThrow();
  });
});

describe("la paleta de un estilo incluido cambia en una versión nueva", () => {
  const noche = estiloPorId("noche")!;
  const viejo = seleccionDe(noche);
  viejo.variables = { ...viejo.variables, "--color-marca": "#123456" };

  it("se vuelve a guardar una vez: el script de arranque ya pinta la nueva en la carga siguiente", () => {
    const a = almacenFalso({ [CLAVE_ESTILO]: JSON.stringify(viejo) });
    expect(correrGuion(a.getItem(CLAVE_ESTILO)).propiedades["--color-marca"]).toBe("#123456");
    expect(ponerAlDiaSeleccion(noche, leerSeleccion(a)!, a)).toBe(true);
    expect(leerSeleccion(a)?.id).toBe("noche");
    expect(correrGuion(a.getItem(CLAVE_ESTILO)).propiedades["--color-marca"]).toBe(noche.colores.marca);
    expect(ponerAlDiaSeleccion(noche, leerSeleccion(a)!, a)).toBe(false);
  });

  it("también si cambian los bordes, el tinte, el contraste o el esquema", () => {
    const s = seleccionDe(noche);
    const cambios = [
      { ...s, variables: { ...s.variables, "--radius-xl": "0.1rem" } },
      { ...s, variables: { ...s.variables, "--factor-tinte": "0.9" } },
      { ...s, contraste: "alto" as const },
      { ...s, esquema: "claro" as const },
    ];
    for (const c of cambios) expect(ponerAlDiaSeleccion(noche, c, almacenFalso())).toBe(true);
  });

  it("si ya está al día no escribe, aunque le falte un color fijo que el script no usa", () => {
    for (const e of ESTILOS_INCLUIDOS) {
      const s = seleccionDe(e);
      delete s.variables["--color-exito"];
      const a = almacenFalso();
      expect(ponerAlDiaSeleccion(e, s, a), e.id).toBe(false);
      expect(a.datos.size, e.id).toBe(0);
    }
  });

  it("sin espacio para guardar, la app sigue y la elección no se pierde", () => {
    const texto = JSON.stringify(viejo);
    const lleno = {
      ...almacenFalso({ [CLAVE_ESTILO]: texto }),
      setItem: () => {
        throw new Error("QuotaExceededError");
      },
    };
    expect(() => ponerAlDiaSeleccion(noche, viejo, lleno)).not.toThrow();
    expect(lleno.getItem(CLAVE_ESTILO)).toBe(texto);
  });

  it("el proveedor lo hace al hidratar, solo con los incluidos: un estilo propio no se toca", () => {
    const f = readFileSync(join(process.cwd(), "src/components/proveedores/EstiloProvider.tsx"), "utf8");
    expect(f.match(/ponerAlDiaSeleccion\(/g)).toHaveLength(1);
    expect(f).toMatch(
      /if \(guardado && incluido\) \{[^}]*aplicarEstiloAlDocumento\(incluido\);\s*ponerAlDiaSeleccion\(incluido, guardado\);\s*\}/,
    );
  });
});

describe("lo guardado antes de los radios del núcleo (ADR-135)", () => {
  const RADIOS_DE_ANTES = {
    "--radius-lg": "0.5rem",
    "--radius-xl": "0.75rem",
    "--radius-2xl": "1rem",
    "--radius-tarjeta": "1rem",
  };

  it("un estilo incluido conserva la elección y se pone al día solo", () => {
    const dia = estiloPorId("dia")!;
    const antes = seleccionDe(dia);
    antes.variables = { ...antes.variables, ...RADIOS_DE_ANTES };
    const a = almacenFalso({ [CLAVE_ESTILO]: JSON.stringify(antes) });
    // El script de arranque lo sigue aceptando entero: no hay un parpadeo al estilo de fábrica.
    expect(correrGuion(a.getItem(CLAVE_ESTILO)).propiedades).toMatchObject({ "--color-fondo": dia.colores.fondo, ...RADIOS_DE_ANTES });
    expect(ponerAlDiaSeleccion(dia, leerSeleccion(a)!, a)).toBe(true);
    expect(correrGuion(a.getItem(CLAVE_ESTILO)).propiedades["--radius-xl"]).toBe("0.375rem");
  });

  it("un estilo propio se lee igual que antes y solo cambia la medida de sus bordes", () => {
    // Tal como quedó escrito en un teléfono: guarda el nombre de la forma, no la medida.
    const { colores } = estiloPorId("noche")!;
    const propio = {
      formato: 1, id: "propio-abc234", nombre: "Mi estilo", autor: "Yo", version: "1.0.0", licencia: "CC0-1.0",
      esquema: "oscuro", contraste: "normal", colores, mapaBase: "dark", radio: "suave",
    };
    const a = almacenFalso({ [CLAVE_ESTILOS_PROPIOS]: JSON.stringify([propio]) });
    const [leido] = leerEstilosPropios(a);
    expect(leido).toEqual(propio);
    expect(variablesCompletas(leido!)["--radius-tarjeta"]).toBe("0.625rem");
    const antes = seleccionDe(leido!);
    antes.variables = { ...antes.variables, ...RADIOS_DE_ANTES };
    expect(correrGuion(JSON.stringify(antes)).propiedades["--color-marca"]).toBe(colores.marca);
  });
});

describe("un registro que la app no reconoce", () => {
  const dia = seleccionDe(estiloPorId("dia")!);
  const malos = [{ ...dia, id: undefined }, { ...dia, esquema: "verde" }].map((m) => JSON.stringify(m));

  it("el script de arranque tampoco lo pinta", () => {
    for (const malo of malos) expect(correrGuion(malo).propiedades, malo).toEqual({});
  });

  it("se detecta para borrarlo y volver al de fábrica", () => {
    for (const malo of [...malos, "no es json"]) {
      expect(seleccionIlegible(almacenFalso({ [CLAVE_ESTILO]: malo })), malo).toBe(true);
    }
    const bueno = JSON.stringify(dia);
    expect(seleccionIlegible(almacenFalso({ [CLAVE_ESTILO]: bueno }))).toBe(false);
    expect(seleccionIlegible(almacenFalso())).toBe(false);
    const proveedor = readFileSync(
      join(process.cwd(), "src/components/proveedores/EstiloProvider.tsx"),
      "utf8",
    );
    expect(proveedor).toMatch(/seleccionIlegible\(\)[^{]*\{\s*borrarSeleccion\(\);/);
  });
});

describe("public/aplicar-estilo.js", () => {
  it("aplica las variables, el esquema y el color de la barra de cada estilo guardado", () => {
    for (const e of ESTILOS_INCLUIDOS) {
      const r = correrGuion(JSON.stringify(seleccionDe(e)));
      expect(r.propiedades["--color-fondo"], e.id).toBe(e.colores.fondo);
      expect(r.propiedades["--color-marca"], e.id).toBe(e.colores.marca);
      expect(r.atributos["data-esquema"], e.id).toBe(e.esquema);
      expect(r.atributos["data-contraste"], e.id).toBe(e.contraste);
      expect(r.propiedades["--factor-tinte"], e.id).toBe(e.contraste === "alto" ? "0.4" : "1");
      expect(r.meta.content, e.id).toBe(e.colores.fondo);
    }
  });

  it("no hace nada si no hay nada guardado o si lo guardado no es legible", () => {
    for (const x of [null, "", "no es json", "{}", '{"v":1}', '{"v":1,"variables":3}']) {
      const r = correrGuion(x);
      expect(Object.keys(r.propiedades), String(x)).toEqual([]);
    }
  });

  it("rechaza todo el estilo si un valor no es hex estricto o rem: nada se interpreta como CSS", () => {
    const base = seleccionDe(estiloPorId("noche")!);
    for (const malo of [
      "red",
      "url(https://x.pe/a.png)",
      "#FFF",
      "#ffffff;background:red",
      "expression(1)",
      "var(--x)",
      "javascript:1",
    ]) {
      const s = { ...base, variables: { ...base.variables, "--color-marca": malo } };
      expect(Object.keys(correrGuion(JSON.stringify(s)).propiedades).length, malo).toBe(0);
    }
    const sMedida = {
      ...base,
      variables: { ...base.variables, "--radius-lg": "10px; display:none" },
    };
    expect(Object.keys(correrGuion(JSON.stringify(sMedida)).propiedades).length).toBe(0);
  });

  it("solo escribe las variables de su lista cerrada, aunque vengan otras", () => {
    const base = seleccionDe(estiloPorId("noche")!);
    const s = {
      ...base,
      variables: { ...base.variables, "--extra": "#ff0000", "background-image": "#ff0000" },
    };
    const r = correrGuion(JSON.stringify(s));
    expect(r.propiedades["--extra"]).toBeUndefined();
    expect(r.propiedades["background-image"]).toBeUndefined();
  });

  it("no usa nada que ejecute o inserte contenido", () => {
    expect(guion).not.toMatch(
      /innerHTML|outerHTML|insertAdjacent|eval\(|new Function|document\.write|createElement|\.src\s*=|fetch\(|XMLHttpRequest/,
    );
  });

  it("el layout lo carga como archivo propio, no como script en línea", () => {
    const layout = readFileSync(join(process.cwd(), "src/app/layout.tsx"), "utf8");
    expect(layout).toMatch(/<script src="\/aplicar-estilo\.js" \/>/);
    expect(layout).not.toMatch(/dangerouslySetInnerHTML/);
  });
});

describe("colores sueltos en los componentes", () => {
  function fuentes(dir: string): string[] {
    return readdirSync(dir).flatMap((n) => {
      const ruta = join(dir, n);
      if (statSync(ruta).isDirectory()) return fuentes(ruta);
      return /\.tsx$/.test(ruta) && !/\.test\./.test(ruta) ? [ruta] : [];
    });
  }

  /** Lo único que puede quedar con color fijo, con su motivo. */
  const PERMITIDO: Record<string, string> = {
    "src/components/ui/LogoGoogle.tsx": "logo de Google: se conserva tal cual",
    "src/components/acceso/PuertaAcceso.tsx": "botón «Continuar con Google»: marca de Google",
    "src/components/acceso/EntrarParaSeguir.tsx": "botón «Entrar con Google»: marca de Google",
    "src/components/cuenta/AccesoGoogle.tsx": "botón «Continuar con Google»: marca de Google",
    "src/components/cuenta/AccesoBorrarCuenta.tsx": "botón «Continuar con Google»: marca de Google",
    "src/components/circulo/PanelCirculo.tsx": "botón «Continuar con Google»: marca de Google",
    "src/components/circulo/VincularCirculo.tsx":
      "QR: oscuro sobre blanco para que lo lea cualquier cámara",
    "src/components/mapa/MapaLeaflet.tsx":
      "atributo stroke de Leaflet: respaldo; manda la clase CSS",
    "src/app/global-error.tsx": "falla el layout raíz: no hay CSS ni estilo que aplicar",
    "src/app/layout.tsx": "theme-color inicial (el de fábrica); el script lo sigue al estilo",
    "src/app/manifest.ts": "colores del manifiesto de instalación (el de fábrica)",
    "src/app/opengraph-image.tsx": "imagen para compartir: no pasa por estilos",
  };

  it("fuera de la lista permitida, ningún componente usa hex, rgb(), text-white, bg-white ni text-[#…]", () => {
    const malas: string[] = [];
    for (const ruta of fuentes(join(process.cwd(), "src"))) {
      const rel = ruta.slice(process.cwd().length + 1).replaceAll("\\", "/");
      if (rel in PERMITIDO) continue;
      const texto = readFileSync(ruta, "utf8");
      for (const [i, linea] of texto.split("\n").entries()) {
        if (
          /#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b(?![0-9a-fA-F])|rgba?\(|\btext-white\b|\bbg-white\b|\btext-\[#|\bbg-\[#/.test(
            linea,
          )
        ) {
          malas.push(`${rel}:${i + 1}: ${linea.trim().slice(0, 80)}`);
        }
      }
    }
    expect(malas).toEqual([]);
  });

  it("nada usa text-fondo sobre un color: el texto sobre la marca es text-sobre-marca", () => {
    const malas: string[] = [];
    for (const ruta of fuentes(join(process.cwd(), "src"))) {
      for (const [i, linea] of readFileSync(ruta, "utf8").split("\n").entries()) {
        if (/\btext-fondo\b/.test(linea)) malas.push(`${ruta}:${i + 1}`);
      }
    }
    expect(malas).toEqual([]);
  });

  it("los botones 105 / 116 / 106 llevan borde propio y colores de emergencia", () => {
    const f = readFileSync(
      join(process.cwd(), "src/components/ui/BotonEmergencia.tsx"),
      "utf8",
    );
    expect(f).toContain("bg-emergencia");
    expect(f).toContain("border-borde-emergencia");
    expect(f).toContain("text-sobre-emergencia");
  });
});

describe("controles sobre el mapa", () => {
  it("ningún control sobre el mapa usa un fondo translúcido: el mapa no es un fondo del estilo", () => {
    const archivos = [
      "src/components/mapa/MapaReportes.tsx",
      "src/components/ui/GrupoChips.tsx",
      "src/components/mapa/MapaMapLibre.tsx",
      "src/components/mapa/mapcn/mapa.tsx",
    ];
    const malas: string[] = [];
    for (const f of archivos) {
      for (const [i, linea] of readFileSync(join(process.cwd(), f), "utf8").split("\n").entries()) {
        if (/\bbg-[a-z-]+\/\d+/.test(linea))
          malas.push(`${f}:${i + 1}: ${linea.trim().slice(0, 80)}`);
      }
    }
    expect(malas).toEqual([]);
  });

  it("los chips activos ponen la superficie opaca por debajo del tinte", () => {
    const css = readFileSync(join(process.cwd(), "src/app/globals.css"), "utf8");
    for (const clase of ["chip-info", "chip-marca", "chip-tipo"]) {
      const bloque = new RegExp(`\\.${clase}\\s*\\{[^}]*var\\(--color-superficie\\)`).test(css);
      expect(bloque, clase).toBe(true);
    }
  });
});

describe("Alto contraste: todo botón tiene borde visible", () => {
  it("la regla de globals.css da borde a los botones con fondo de superficie sin borde propio", () => {
    const css = readFileSync(join(process.cwd(), "src/app/globals.css"), "utf8");
    expect(css).toMatch(
      /:root\[data-contraste="alto"\] \.toque\[class\*="bg-superficie"\]:not\(\[class\*="border"\]\)\s*\{\s*border:\s*1px solid var\(--color-borde\)/,
    );
  });

  it("en Alto contraste el borde separa los botones del fondo y de la superficie (3:1)", () => {
    const e = estiloPorId("alto-contraste")!;
    for (const f of [e.colores.fondo, e.colores.superficie, e.colores.superficieAlta]) {
      expect(razonContraste(e.colores.borde, f)).toBeGreaterThanOrEqual(3);
    }
  });
});
