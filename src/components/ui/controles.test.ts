import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { focoAlCerrar } from "@/components/reportes/foco-al-cerrar";
import { ESTILOS_INCLUIDOS } from "@/lib/estilos/catalogo";
import { mezclar, razonContraste } from "@/lib/estilos/contraste";
import { coloresDeCategoria } from "@/lib/estilos/fijos";
import { ALFA_TINTE } from "@/lib/estilos/validar";
import { archivos } from "@/textos-visibles.test.util";
import { clasesDeBoton } from "./Boton";
import { CampoArea, CampoLista, CampoTexto } from "./Campo";
import { GrupoChips } from "./GrupoChips";
import { Interruptor } from "./Interruptor";
import { Tarjeta, TituloSeccion } from "./primitivos";

const nada = () => undefined;
const leer = (ruta: string) => readFileSync(join(process.cwd(), ruta), "utf8");
const etiquetas = (html: string, tag: string) => html.match(new RegExp(`<${tag}\\b[^>]*>`, "g")) ?? [];

describe("GrupoChips", () => {
  const opciones = [
    { valor: "todo", texto: "Todo (3)" },
    { valor: "a", texto: "Sentido (1)", nombre: "Sismos sentidos por vecinos (1)", categoria: { color: "#123456", icono: "sismo" } },
  ] as const;
  const dibujar = (valor: "todo" | "a" | null) =>
    renderToStaticMarkup(
      createElement(GrupoChips<"todo" | "a">, { etiqueta: "Qué se muestra", opciones, valor, onCambio: nada }),
    );

  it("tiene nombre de grupo y dice cuál está activa, y solo esa (V2-041)", () => {
    const html = dibujar("todo");
    expect(html).toMatch(/^<div[^>]*role="group"/);
    expect(html).toContain('aria-label="Qué se muestra"');
    const [todo, a] = etiquetas(html, "button");
    expect(todo).toContain('aria-pressed="true"');
    expect(a).toContain('aria-pressed="false"');
    expect(a).toContain('aria-label="Sismos sentidos por vecinos (1)"');
    expect(dibujar(null)).not.toContain('aria-pressed="true"');
  });

  it("el número se ve entre paréntesis y se lee pegado al nombre; sin saberlo no se pone nada", () => {
    const con = (cuenta?: number, nombre?: string) =>
      renderToStaticMarkup(
        createElement(GrupoChips<"a">, { etiqueta: "x", opciones: [{ valor: "a", texto: "Todo", cuenta, nombre }], valor: null, onCambio: nada }),
      );
    expect(con(0)).toContain('aria-label="Todo (0)"');
    expect(con(3).replace(/<[^>]*>/g, "")).toBe("Todo (3)");
    // Con letra grande baja entero: «Avisos» y «(56)», no «Avisos (» y «56)» (VS-40).
    expect(con(3)).toMatch(/Todo <span class="whitespace-nowrap">\((?:(?!<\/button>).)*\)<\/span><\/span><\/button>/);
    expect(con(3, "Todos los avisos")).toContain('aria-label="Todos los avisos (3)"');
    expect(con().replace(/<[^>]*>/g, "")).toBe("Todo");
    expect(con()).not.toContain('aria-label="Todo');
  });

  it("la marca de lo elegido es una, va dentro de su botón y no recibe toques ni se lee", () => {
    const marcas = (html: string) => html.match(/<span aria-hidden="true"[^>]*pointer-events-none absolute[^>]*>/g) ?? [];
    for (const valor of ["todo", "a"] as const) {
      expect(marcas(dibujar(valor))).toHaveLength(1);
      expect(marcas(dibujar(valor).split("</button>")[valor === "todo" ? 0 : 1]!)).toHaveLength(1);
    }
    expect(marcas(dibujar(null))).toHaveLength(0);
    // Sin Motion está puesta y a la vista.
    expect(marcas(dibujar("a"))[0]).not.toMatch(/opacity:0\b/);
  });

  it("con `visto`, el elegido lo lleva además del color (C9), y el chip mide lo mismo elegido o no", () => {
    const html = renderToStaticMarkup(
      createElement(GrupoChips<"todo" | "a">, { etiqueta: "x", opciones: opciones.map((o) => ({ ...o })), valor: "todo", onCambio: nada, visto: true }),
    );
    const [todo, a] = html.split("</button>");
    expect(todo).toContain('d="m5 12.5 4.5 4.5L19 7"');
    expect(a).not.toContain('d="m5 12.5 4.5 4.5L19 7"');
    for (const b of etiquetas(html, "button")) expect(b).toContain("px-[calc(9px+0.5625rem)]");
    expect(dibujar("todo").split("</button>")[0]).not.toContain("<svg");
  });

  it("en la tira que se desplaza, el contorno de foco va por dentro: por fuera se cortaba", () => {
    const tira = renderToStaticMarkup(
      createElement(GrupoChips<"todo" | "a">, { etiqueta: "x", opciones, valor: "a", onCambio: nada, desplaza: true }),
    );
    for (const b of etiquetas(tira, "button")) expect(b).toMatch(/focus-visible:-outline-offset-\d!/);
    expect(dibujar("a")).not.toMatch(/outline-offset/);
  });

  it("miden 44 px, y la categoría activa lleva su color en el borde y el tinte, sin relleno (ADR-128)", () => {
    for (const b of etiquetas(dibujar("a"), "button")) {
      expect(b).toContain("toque");
      expect(b).toContain('type="button"');
    }
    expect(etiquetas(dibujar("a"), "button")[1]).toMatch(/\btext-texto\b/);
    const marca = dibujar("a").match(/<span aria-hidden="true"[^>]*pointer-events-none absolute[^>]*>/)?.[0];
    expect(marca).toContain("chip-tipo");
    expect(marca).toContain("--color-chip:#123456;border-color:#123456");
    expect(marca).not.toContain("background-color");
    expect(etiquetas(dibujar("todo"), "button")[1]).not.toContain("#123456");
  });

  it("una categoría lleva siempre su icono, elegida o no; las demás opciones, ninguno", () => {
    for (const valor of ["todo", "a"] as const) {
      const [todo, a] = dibujar(valor).split("</button>");
      expect(todo).not.toContain("<svg");
      expect(a).toMatch(/style="color:#123456"><svg[^>]*aria-hidden="true"/);
    }
  });

  it("sobre el tinte de cada categoría se leen el texto, el icono y el contorno de foco", () => {
    for (const e of ESTILOS_INCLUIDOS) {
      for (const color of Object.values(coloresDeCategoria(e))) {
        const fondo = mezclar(color, e.colores.superficie, 0.2);
        expect(razonContraste(e.colores.texto, fondo), e.id).toBeGreaterThanOrEqual(e.contraste === "alto" ? 7 : 4.5);
        expect(razonContraste(color, fondo), e.id).toBeGreaterThanOrEqual(3);
        expect(razonContraste(e.colores.marca, fondo), e.id).toBeGreaterThanOrEqual(3);
      }
    }
  });
});

describe("GrupoChips con teclado (V2-085)", () => {
  type Chip = ReactElement<{ onFocus?: (e: unknown) => void }>;
  const chip = (desplaza: boolean) =>
    (GrupoChips({ etiqueta: "x", opciones: [{ valor: "a", texto: "A" }], valor: "a", onCambio: () => undefined, desplaza }) as ReactElement<{ children: Chip[] }>).props.children[0]!;

  it("en la tira que se arrastra, el chip enfocado con Tab se corre hasta verse; con el dedo no se mueve", () => {
    const scrollIntoView = vi.fn();
    const enfocar = (teclado: boolean) => chip(true).props.onFocus?.({ currentTarget: { matches: () => teclado, scrollIntoView } });
    enfocar(false);
    expect(scrollIntoView).not.toHaveBeenCalled();
    enfocar(true);
    expect(scrollIntoView).toHaveBeenCalledExactlyOnceWith({ block: "nearest", inline: "center" });
    expect(chip(false).props.onFocus).toBeUndefined();
  });
});

describe("GrupoChips al tocar", () => {
  type Boton = ReactElement<{ onClick: () => void }>;
  const tocar = (indice: number, alQuitar?: () => void) => {
    const onCambio = vi.fn();
    // No usa hooks: se puede llamar y tocar sus botones sin navegador.
    const grupo = GrupoChips({
      etiqueta: "Desde cuándo",
      opciones: [
        { valor: "hoy", texto: "Hoy" },
        { valor: "todo", texto: "Siempre" },
      ],
      valor: "hoy",
      onCambio,
      alQuitar,
    }) as ReactElement<{ children: Boton[] }>;
    grupo.props.children[indice]!.props.onClick();
    return onCambio;
  };

  it("otra opción la elige; la activa se quita solo si la pantalla dice cómo", () => {
    const alQuitar = vi.fn();
    expect(tocar(1, alQuitar)).toHaveBeenCalledExactlyOnceWith("todo");
    expect(alQuitar).not.toHaveBeenCalled();
    expect(tocar(0, alQuitar)).not.toHaveBeenCalled();
    expect(alQuitar).toHaveBeenCalledOnce();
    expect(tocar(0)).not.toHaveBeenCalled();
  });
});

describe("Interruptor", () => {
  const dibujar = (p: Partial<Parameters<typeof Interruptor>[0]> = {}) =>
    renderToStaticMarkup(createElement(Interruptor, { texto: "Avisarme", activo: false, onCambio: nada, ...p }));

  it("la fila entera es el botón, con el texto como nombre y su estado", () => {
    const [boton] = etiquetas(dibujar(), "button");
    expect(boton).toContain('role="switch"');
    expect(boton).toContain('aria-checked="false"');
    expect(boton).toContain("toque");
    expect(dibujar()).toMatch(/<button[^>]*><span[^>]*>Avisarme<\/span>/);
    expect(etiquetas(dibujar({ activo: true }), "button")[0]).toContain('aria-checked="true"');
    expect(etiquetas(dibujar({ deshabilitado: true }), "button")[0]).toMatch(/ disabled=/);
  });

  it("el detalle se lee como descripción", () => {
    const html = dibujar({ detalle: "Es una prueba" });
    const id = /aria-describedby="([^"]+)"/.exec(html)?.[1];
    expect(id).toBeTruthy();
    expect(html).toContain(`<p id="${id}"`);
  });
});

describe("Campo", () => {
  it.each([
    ["texto", CampoTexto, "input"],
    ["lista", CampoLista, "select"],
    ["área", CampoArea, "textarea"],
  ] as const)("%s: etiqueta, error y ayuda quedan conectados", (_n, Campo, tag) => {
    const C = Campo as typeof CampoTexto;
    const html = renderToStaticMarkup(
      createElement(C, { id: "x", etiqueta: "Nombre", error: "Falta", ayuda: "Solo tú lo ves" }),
    );
    expect(html).toContain('<label for="x"');
    const [control] = etiquetas(html, tag);
    expect(control).toContain('aria-invalid="true"');
    expect(control).toContain('aria-describedby="x-error x-ayuda"');
    expect(control).toContain("border-alerta");
    expect(html).toMatch(/<p id="x-error" role="alert"[^>]*>Falta/);
    expect(html).toContain('id="x-ayuda"');
    const sano = renderToStaticMarkup(createElement(C, { id: "x", etiqueta: "Nombre", etiquetaOculta: true }));
    expect(sano).not.toMatch(/aria-invalid|aria-describedby|role="alert"/);
    expect(sano).toContain('class="sr-only"');
  });
});

describe("Borde y letra de los controles", () => {
  it("el campo y el botón secundario usan un borde que pasa 3:1 por dentro y por fuera en cada estilo", () => {
    const campo = etiquetas(renderToStaticMarkup(createElement(CampoTexto, { etiqueta: "x" })), "input")[0];
    for (const clases of [campo, clasesDeBoton("secundario")]) expect(clases).toMatch(/\bborder-tenue\b/);
    for (const { id, colores: c } of ESTILOS_INCLUIDOS)
      for (const fondo of [c.fondo, c.superficie, c.superficieAlta])
        expect(razonContraste(c.tenue, fondo), id).toBeGreaterThanOrEqual(3);
  });

  it("lo que se toca no se queda con el borde que solo separa ni con uno de color diluido (ADR-129)", () => {
    const css = leer("src/app/globals.css");
    expect(css).toMatch(/@layer utilities \{\s*\.border-borde:where\(\.toque, a, button\) \{\s*border-color: var\(--color-tenue\)/);
    expect(css).toMatch(/\.tarjeta:where\(a, button, \.peer \+ \*\) \{\s*border-color: var\(--color-tenue\)/);
    const diluidos: string[] = [];
    for (const ruta of archivos(join(process.cwd(), "src"))) {
      if (!ruta.endsWith(".tsx")) continue;
      for (const [etiqueta] of readFileSync(ruta, "utf8").matchAll(/<(?:button|a|Link|input|select|textarea|BotonConfirmar)\b[\s\S]*?className=(?:"[^"]*"|\{[^}]*`[\s\S]*?`\})/g)) {
        const m = /(?<![\w:-])border-(?:marca|alerta|ambar|info|exito)\/\d+/.exec(etiqueta);
        if (m) diluidos.push(`${ruta.replaceAll("\\", "/").split("/").pop()}: ${m[0]}`);
      }
    }
    // Pendiente: el botón de ubicación del mapa, ya encendido, da 2,1:1 en Día.
    expect(diluidos.filter((d) => d !== "MapaReportes.tsx: border-info/50")).toEqual([]);
  });

  it("los campos van a 16 px: con menos, el iPhone agranda la página al enfocarlos", () => {
    for (const [C, tag] of [[CampoTexto, "input"], [CampoLista, "select"], [CampoArea, "textarea"]] as const) {
      const [control] = etiquetas(renderToStaticMarkup(createElement(C as typeof CampoTexto, { etiqueta: "x" })), tag);
      expect(control).toMatch(/\btext-base\b/);
      expect(control).not.toMatch(/\btext-(xs|sm)\b/);
    }
  });

  it("el disco del contacto en el mapa usa el tinte que valida cada estilo", () => {
    const css = leer("src/app/globals.css");
    expect(css).toContain(`color-mix(in srgb, var(--color-contacto) ${ALFA_TINTE * 100}%, var(--color-fondo))`);
  });
});

describe("Tarjeta y TituloSeccion", () => {
  it("cada tarjeta lleva un solo relleno, para que no gane el que no se pidió", () => {
    const clase = (p: object) => /class="([^"]*)"/.exec(renderToStaticMarkup(createElement(Tarjeta, p)))?.[1];
    expect(clase({})).toBe("tarjeta relleno-lados py-4");
    expect(clase({ relleno: "chico" })).toBe("tarjeta p-[16px]");
    expect(clase({ relleno: "ninguno", className: "overflow-hidden" })).toBe("tarjeta overflow-hidden");
    expect(renderToStaticMarkup(createElement(Tarjeta, { como: "ul", id: "l", hidden: true }))).toMatch(
      /^<ul id="l" hidden=""/,
    );
  });

  it("el interruptor baja de línea con letra grande y no parte las palabras del texto (V2-141)", () => {
    const f = readFileSync("src/components/ui/Interruptor.tsx", "utf8");
    expect(f).toMatch(/role="switch"[\s\S]*?className="toque flex w-full flex-wrap /);
    expect(f).toContain("flex-1 basis-[min(100%,8.5rem)]");
  });

  it("con la letra grande los lados no crecen: una palabra larga entra entera a 320 px (V2-134)", () => {
    expect(leer("src/app/globals.css")).toContain("padding-inline: max(8px, min(1rem, calc(20px - 0.25rem)));");
    expect(leer("src/app/page.tsx")).not.toMatch(/<(header|section|footer) className="[^"]*\bpx-4\b/);
  });

  it("el título respeta su nivel y baja la acción de renglón si no cabe", () => {
    const html = renderToStaticMarkup(createElement(TituloSeccion, { nivel: 3, id: "t" } as Parameters<typeof TituloSeccion>[0], "Tu reporte"));
    expect(html).toContain('<h3 id="t" class="etiqueta-seccion">Tu reporte</h3>');
    expect(html).toContain("flex-wrap");
  });
});

describe("Hoja de detalle: abrir, cerrar y cambiar de aviso", () => {
  it("se anima al abrir y al cerrar: nace cerrada y no se desmonta hasta terminar de bajar", () => {
    const hoja = leer("src/components/reportes/HojaDetalle.tsx");
    expect(hoja).toContain("open={abierta && montada}");
    expect(hoja).toMatch(/if \(quedoAbierta \|\| !montada \|\| abierta\) return;[\s\S]{0,250}\n\s*alCerrarse\(\);/);
    // Otro aviso empieza sin preguntas ni errores del anterior.
    expect(hoja).toMatch(/<Contenido\s+key=\{reporte\.id\}/);
    for (const p of ["src/components/mapa/MapaReportes.tsx", "src/components/cuenta/PanelCuenta.tsx"])
      expect(leer(p), p).toMatch(/<HojaDetalle\s+reporte=\{detalle\}\s+onCerrar=/);
  });

  it("el foco vuelve al último aviso abierto, también si se abrió mientras la hoja bajaba (V2-029)", () => {
    const hoja = leer("src/components/reportes/HojaDetalle.tsx");
    expect(hoja).toContain("}, [abierta, pagina, reporte.id]);");
    expect(hoja).toContain('if (!recuadro) return focoAlCerrar(origen.current, document.getElementById("contenido"));');
    // Solo «Ver en el mapa» lleva el foco a otro sitio, y se olvida al abrir otro aviso (ADR-145).
    expect(hoja).toContain("haciaElMapa.current ? mapa?.current : null");
    expect(hoja).toMatch(/if \(!abierta\) \{[\s\S]{0,250}return;\s*\}\s*haciaElMapa\.current = false;/);
  });

  it("si lo que la abrió ya no está (se borró), el foco va al contenido y no a body", async () => {
    const enfocado = vi.fn();
    const contenido = { focus: enfocado } as unknown as HTMLElement;
    const elemento = (isConnected: boolean) => ({ isConnected }) as HTMLElement;
    const vivo = elemento(true);
    expect(focoAlCerrar(vivo, contenido)).toBe(vivo);
    await Promise.resolve();
    expect(enfocado).not.toHaveBeenCalled();
    // Sin origen (se abrió con un enlace, ADR-150): Base UI lo dejaba en `body`.
    expect(focoAlCerrar(null, contenido)).toBe(false);
    await Promise.resolve();
    expect(enfocado).toHaveBeenCalledOnce();
    enfocado.mockClear();
    // `false`: Base UI no lo mueve después.
    expect(focoAlCerrar(elemento(false), contenido)).toBe(false);
    await Promise.resolve();
    expect(enfocado).toHaveBeenCalledOnce();
    expect(leer("src/app/layout.tsx")).toContain('id="contenido" tabIndex={-1}');
  });

  it("ningún efecto devuelve lo que devuelva `scroll…`: en Chrome es una promesa y React falla al limpiar", () => {
    const malas = [...archivos(join(process.cwd(), "src"))].filter((ruta) =>
      /use(?:Layout)?Effect\(\(\) => [^{\n]*\.scroll/.test(readFileSync(ruta, "utf8")),
    );
    expect(malas).toEqual([]);
  });

  it("sin haber abierto ningún aviso no se dibuja ni se descarga nada", () => {
    expect(leer("src/components/reportes/HojaDetalleBajoDemanda.tsx")).toContain("if (!visible || enTerminos) return null;");
  });
});

it("Dialogo: confirmar no se cierra tocando fuera y siempre queda montado para animar el cierre", () => {
  const d = leer("src/components/ui/Dialogo.tsx");
  expect(d).toContain('disablePointerDismissal={tipo === "confirmar"}');
  expect(d).toContain('"alertdialog"');
  expect(d).toContain("open={abierto}");
});

describe("medidas del núcleo (ADR-135)", () => {
  const css = leer("src/app/globals.css").replace(/\/\*[\s\S]*?\*\//g, "");
  /** Cada chip con lo que lleva dentro: el borde del elegido es el de su marca. */
  const chips = (valor: "a" | "b", tono: "marca" | "info") =>
    renderToStaticMarkup(
      createElement(GrupoChips<"a" | "b">, {
        etiqueta: "x",
        opciones: [{ valor: "a", texto: "A" }, { valor: "b", texto: "B" }],
        valor,
        onCambio: nada,
        tono,
      }),
    ).split("</button>");

  it("el borde de los filtros se ve en todos los estilos: 3:1 contra lo que tienen al lado", () => {
    for (const tono of ["marca", "info"] as const) {
      const [elegido, otro] = chips("a", tono);
      expect(elegido).toMatch(new RegExp(`\\bborder-${tono}(?!/)\\b`));
      expect(otro).toContain("border-tenue");
      for (const { id, colores } of ESTILOS_INCLUIDOS)
        for (const fondo of [colores.fondo, colores.superficie]) {
          expect(razonContraste(colores[tono], fondo), `${id} ${tono}`).toBeGreaterThanOrEqual(3);
          expect(razonContraste(colores.tenue, fondo), `${id} tenue`).toBeGreaterThanOrEqual(3);
        }
    }
  });

  it("botones con radio de control, avisos con radio de panel y filtros como píldora", () => {
    for (const t of ["chico", "normal", "grande"] as const) expect(clasesDeBoton("primario", t), t).toContain("rounded-xl");
    expect(leer("src/components/ui/primitivos.tsx")).toMatch(/rounded-tarjeta border p-/);
    expect(chips("a", "marca")[0]).toContain("rounded-[22px]");
  });

  it("al 200 % el relleno de «Reintentar» no baja de 0,75rem: da el ancho a los tres botones rojos", () => {
    expect(clasesDeBoton("primario")).toContain("px-[max(16px,0.75rem)]");
  });

  it("un título pesa 700 en toda la app; los rótulos y el texto de un aviso breve no son títulos", () => {
    const regla = /:is\(h1, h2, h3\):not\(\.etiqueta-seccion, \.aviso-breve \*\) \{([^}]*)\}/.exec(css)?.[1];
    expect(regla).toContain("font-weight: 700;");
    expect(regla).toContain("letter-spacing: -0.01em;");
    expect(/\.etiqueta-seccion \{([^}]*)\}/.exec(css)?.[1]).toContain("font-size: 0.75rem;");
  });

  it("al avanzar con Tab, lo enfocado se detiene encima de la barra y de «Publicar» (V2-080)", () => {
    const barra = "calc(var(--alto-barra) + env(safe-area-inset-bottom, 0px)";
    expect(css).toContain(`scroll-padding-bottom: ${barra} + 1rem);`);
    // El bloque que se pega es hijo directo del paso y su botón lleva `accion-inmediata`: de eso dependen las reglas.
    expect(css).toContain("#paso-reporte > .sticky:has(.accion-inmediata) {");
    expect(css).toContain(`bottom: min(var(--hay-alto), ${barra} + 0.5rem));`);
    // 25,5rem: con letra normal sigue pegado en un iPhone de 320 × 568 con la barra de Safari (454 px, ADR-142).
    expect(css).toContain("--hay-alto: calc((100svh - 25.5rem) * 999);");
    // En un área de texto el navegador solo mira el cursor: se pide que se vea entera.
    expect(leer("src/components/ui/Campo.tsx")).toContain('scrollIntoView({ block: "nearest" })');
    const flujo = leer("src/components/reportar/FlujoReporte.tsx");
    expect(flujo).toMatch(/<div className="sticky bottom-\[calc\(var\(--alto-barra\)[^"]*">[\s\S]{0,1200}\binmediato\b/);
    expect(flujo).toContain('id="paso-reporte"');
  });

  it("el texto de lectura va a 16 px, 1,6 de interlineado y unas 68 letras por renglón", () => {
    const regla = /\.lectura \{([^}]*)\}/.exec(css)?.[1];
    for (const r of ["max-width: 32.5rem;", "font-size: 1rem;", "line-height: 1.6;"]) expect(regla).toContain(r);
    for (const ruta of ["legal/DocumentoEnRevision", "arquitectura/PanelArquitectura", "cuenta/PanelCuenta"])
      expect(leer(`src/components/${ruta}.tsx`), ruta).toMatch(/className="[^"]*\blectura\b/);
  });

  it("recibir el foco no cambia la forma de una píldora", () => {
    const [antesDeCapas, base] = css.split("@layer base");
    expect(/:focus-visible \{([^}]*)\}/.exec(antesDeCapas!)?.[1]).not.toContain("border-radius");
    expect(/:focus-visible \{([^}]*)\}/.exec(base!)?.[1]).toContain("border-radius");
  });
});
