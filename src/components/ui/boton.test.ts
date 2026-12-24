import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Boton, clasesDeBoton, FilaBotones } from "./Boton";
import { BotonEnlace } from "./BotonEnlace";
import { BotonEmergencia } from "./BotonEmergencia";
import { Aviso, EtiquetaEstado, EtiquetaSimulado } from "./primitivos";

const clasesDe = (html: string) => /class="([^"]*)"/.exec(html)?.[1]?.split(" ") ?? [];

/** La etiqueta de apertura JSX que empieza en `desde`: hasta el `>` que no está dentro de llaves. */
function aperturaDesde(texto: string, desde: number): string {
  let llaves = 0;
  for (let i = desde; i < texto.length; i++) {
    if (texto[i] === "{") llaves++;
    else if (texto[i] === "}") llaves--;
    else if (texto[i] === ">" && llaves === 0) return texto.slice(desde, i + 1);
  }
  return texto.slice(desde);
}

describe("Boton", () => {
  it("toda variante mide 44 px como mínimo y solo se encoge si no se pidió menos movimiento", () => {
    for (const v of ["primario", "secundario", "peligro", "texto", "icono"] as const) {
      const clases = clasesDeBoton(v).split(" ");
      expect(clases, v).toContain("toque");
      expect(clases.filter((c) => c.includes("scale")), v).toEqual(["motion-safe:active:scale-[0.98]"]);
      expect(clases.join(" "), v).not.toContain("emergencia");
    }
  });

  it("inmediato (publicar, reintentar) responde sin transición ni escala", () => {
    const html = renderToStaticMarkup(createElement(Boton, { inmediato: true, tamano: "grande" }, "Publicar"));
    expect(clasesDe(html)).toEqual(expect.arrayContaining(["toque", "accion-inmediata", "bg-marca"]));
    expect(clasesDe(html).join(" ")).not.toMatch(/scale|transition|animate/);
    expect(clasesDeBoton()).not.toContain("accion-inmediata");
  });

  it("el grande apagado se lee: gris y no translúcido; los demás se atenúan (V1-034)", () => {
    const grande = clasesDe(renderToStaticMarkup(createElement(Boton, { tamano: "grande" }, "Falta la ubicación")));
    expect(grande).toEqual(expect.arrayContaining(["disabled:bg-superficie-alta", "disabled:text-tenue"]));
    expect(grande).not.toContain("disabled:opacity-50");
    expect(clasesDe(renderToStaticMarkup(createElement(Boton, null, "x")))).toContain("disabled:opacity-50");
  });

  it("ninguno lleva sombra: solo la lleva lo que flota sobre el mapa", () => {
    for (const t of ["chico", "normal", "grande"] as const) expect(clasesDeBoton("primario", t), t).not.toContain("shadow");
  });

  it("solo la primaria va rellena con la marca", () => {
    const rellenas = (["primario", "secundario", "peligro", "texto", "icono"] as const).filter((v) =>
      /\bbg-marca\b/.test(clasesDeBoton(v)),
    );
    expect(rellenas).toEqual(["primario"]);
  });

  it("no envía formularios por accidente y, cargando, se apaga sin callar su texto", () => {
    const quieto = renderToStaticMarkup(createElement(Boton, null, "Enviar"));
    expect(quieto).toContain('type="button"');
    expect(quieto).not.toMatch(/ disabled=/);
    const cargando = renderToStaticMarkup(createElement(Boton, { cargando: true }, "Enviando…"));
    expect(cargando).toContain('disabled=""');
    expect(cargando).toContain("cursor-progress");
    // Con aria-busy, algunos lectores no leerían «Enviando…».
    expect(cargando).not.toContain("aria-busy");
  });

  it("el enlace interno usa Link; tel: y http: son un <a> que conserva target y rel", () => {
    const tel = renderToStaticMarkup(createElement(BotonEnlace, { href: "tel:105" }, "Llamar"));
    expect(tel).toMatch(/^<a [^>]*href="tel:105"/);
    const fuera = renderToStaticMarkup(
      createElement(
        BotonEnlace,
        { href: "https://example.com", target: "_blank", rel: "noopener noreferrer", variante: "secundario" },
        "Ver",
      ),
    );
    expect(fuera).toContain('target="_blank"');
    expect(fuera).toContain('rel="noopener noreferrer"');
    expect(clasesDe(fuera)).toContain("border-tenue");
  });

  it("en fila, los botones que no caben bajan de renglón en vez de desbordar", () => {
    const clases = clasesDe(renderToStaticMarkup(createElement(FilaBotones, null, "x")));
    expect(clases).toEqual(expect.arrayContaining(["flex", "flex-wrap", "*:flex-auto"]));
  });

  it("quien lo usa solo lo coloca: el color, el relleno y la letra salen de la variante", () => {
    const fuentes = (dir: string): string[] =>
      readdirSync(dir).flatMap((n) => {
        const ruta = join(dir, n);
        if (statSync(ruta).isDirectory()) return fuentes(ruta);
        return ruta.endsWith(".tsx") ? [ruta] : [];
      });
    const malas: string[] = [];
    let usos = 0;
    for (const ruta of fuentes(join(process.cwd(), "src"))) {
      const texto = readFileSync(ruta, "utf8");
      for (const m of texto.matchAll(/<Boton(?:Enlace|Reintento)?(?=\s)/g)) {
        usos++;
        const clases = /\sclassName=(?:"([^"]*)"|(\{)(?!className\}))/.exec(aperturaDesde(texto, m.index));
        // Uno calculado no se puede revisar aquí, así que no se admite; reenviar el recibido, sí:
        // quien lo escribió se revisa donde lo escribió.
        if (clases?.[2]) malas.push(`${ruta}: className calculado`);
        for (const c of clases?.[1]?.split(" ") ?? []) {
          if (!/^(w-full|shrink-0|flex-1|-?m[xytblr]?-[\w.]+)$/.test(c)) malas.push(`${ruta}: ${c}`);
        }
      }
    }
    expect(usos).toBeGreaterThan(20);
    expect(malas).toEqual([]);
  });
});

describe("BotonEmergencia", () => {
  it("llama al número, lo dice completo y no se mueve", () => {
    const html = renderToStaticMarkup(createElement(BotonEmergencia, { numero: "105", nombre: "Policía" }));
    expect(html).toContain('href="tel:105"');
    expect(html).toContain('aria-label="105 Policía: llamar"');
    expect(clasesDe(html)).toEqual(expect.arrayContaining(["toque", "bg-emergencia", "accion-inmediata"]));
    expect(clasesDe(html).join(" ")).not.toMatch(/scale|transition|animate|marca/);
  });
});

describe("Etiqueta y Aviso", () => {
  it("las etiquetas de estado conservan su texto", () => {
    expect(renderToStaticMarkup(createElement(EtiquetaSimulado))).toContain(">Simulado<");
    expect(renderToStaticMarkup(createElement(EtiquetaEstado, { estado: "listo" }))).toContain(">Listo<");
    expect(renderToStaticMarkup(createElement(EtiquetaEstado, { estado: "pendiente-equipo" }))).toContain(
      ">Pendiente de despliegue<",
    );
  });

  it("«Simulado» informa: va en gris y deja el ámbar para actuar y avisar (ADR-128)", () => {
    for (const html of [
      renderToStaticMarkup(createElement(EtiquetaSimulado)),
      renderToStaticMarkup(createElement(EtiquetaEstado, { estado: "simulado" })),
    ]) {
      expect(clasesDe(html)).toEqual(expect.arrayContaining(["border-borde", "bg-superficie-alta", "text-suave"]));
      expect(html).not.toMatch(/ambar|marca/);
    }
  });

  it("con letra grande, el texto del aviso baja debajo del icono y no se sale del recuadro", () => {
    const html = renderToStaticMarkup(createElement(Aviso, { icono: "alerta" } as Parameters<typeof Aviso>[0], "Texto"));
    expect(clasesDe(html)).toContain("flex-wrap");
    expect(html).toContain("min-w-[min(100%,9rem)]");
  });
});
