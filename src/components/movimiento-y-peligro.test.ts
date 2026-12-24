import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LlamarEmergencia } from "@/components/emergencia/LlamarEmergencia";
import estilos from "@/data/estilos.json";
import type { TokenColor } from "@/lib/estilos/tipos";
import { evaluarContraste } from "@/lib/estilos/validar";

/**
 * El rojo relleno es solo para llamar al 105, 116 y 106; lo que borra o denuncia usa la variante
 * «peligro» (borde y texto en `alerta`, sin relleno). Y nada se mueve si el vecino pidió menos
 * movimiento. Se leen las fuentes como texto, igual que accesibilidad.test.ts.
 */

/** Ninguna pantalla los usa: conservan su código viejo. Si alguien los vuelve a usar, la prueba falla. */
const SIN_USO = [
  "src/components/inicio/PortalMapa.tsx",
  "src/components/inicio/ResumenRed.tsx",
  "src/components/landing/VistaEventosPublica.tsx",
];
/** Sigue montado en layout.tsx, pero no se muestra desde el 13 de agosto (`votacionAbierta`). */
const APAGADO = "src/components/promocion/AvisoVotacion.tsx";

function fuentes(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const ruta = join(dir, n);
    if (statSync(ruta).isDirectory()) return fuentes(ruta);
    return /\.tsx?$/.test(ruta) && !ruta.endsWith(".test.ts") ? [ruta] : [];
  });
}
const FUENTES = fuentes(join(process.cwd(), "src")).map((ruta) => ({
  rel: ruta.slice(process.cwd().length + 1).replaceAll("\\", "/"),
  texto: readFileSync(ruta, "utf8"),
}));
const leer = (rel: string) => {
  const f = FUENTES.find((x) => x.rel === rel);
  if (!f) throw new Error(`no existe ${rel}`);
  return f.texto;
};
/** Cada palabra de las cadenas de clases, con sus variantes: `motion-safe:active:scale-[0.98]`. */
const palabras = (texto: string) => texto.split(/[\s"'`{}]+/);

describe("los componentes exceptuados siguen sin uso", () => {
  it.each(SIN_USO)("%s no lo importa nadie", (rel) => {
    const nombre = rel.split("/").pop()!.replace(".tsx", "");
    const usos = FUENTES.filter(
      (f) => f.rel !== rel && new RegExp(`import[^;]*\\b${nombre}\\b`).test(f.texto),
    ).map((f) => f.rel);
    expect(usos).toEqual([]);
  });
});

describe("rojo de emergencia", () => {
  it("bg-emergencia solo está en los botones 105 / 116 / 106 y en su vista previa", () => {
    const con = FUENTES.filter((f) => /\bbg-emergencia\b/.test(f.texto))
      .map((f) => f.rel)
      .filter((rel) => !SIN_USO.includes(rel));
    expect(con.sort()).toEqual([
      "src/components/cuenta/VistaPrevia.tsx",
      "src/components/emergencia/LlamarEmergencia.tsx",
    ]);
  });

  it("los tres botones no se mueven ni se animan al tocarlos: solo cambia el brillo", () => {
    const html = renderToStaticMarkup(createElement(LlamarEmergencia));
    const enlaces = [...html.matchAll(/<a [^>]*href="tel:(\d+)"[^>]*class="([^"]*)"|<a [^>]*class="([^"]*)"[^>]*href="tel:(\d+)"/g)];
    expect(enlaces.map((m) => m[1] ?? m[4]).sort()).toEqual(["105", "106", "116"]);
    for (const m of enlaces) {
      const clases = m[2] ?? m[3] ?? "";
      expect(clases).toContain("bg-emergencia");
      expect(clases).toContain("active:brightness-");
      expect(clases).not.toMatch(/scale|translate|rotate|transition|animate|marca/);
    }
  });
});

describe("variante «peligro»", () => {
  const BOTONES: [string, string][] = [
    ["src/components/reportes/ReportarAviso.tsx", '"Enviar"'],
    ["src/components/reportes/HojaDetalle.tsx", '"Sí, borrar"'],
    ["src/components/cuenta/BorrarCuenta.tsx", '"Sí, borrar mi cuenta"'],
  ];

  it.each(BOTONES)("%s: el botón %s lleva borde y texto en alerta, sin relleno", (rel, etiqueta) => {
    const texto = leer(rel);
    const fin = texto.indexOf(etiqueta);
    expect(fin).toBeGreaterThan(-1);
    const boton = texto.slice(texto.lastIndexOf("<button", fin), fin);
    const clases = /className="([^"]*)"/.exec(boton)?.[1]?.split(" ") ?? [];
    expect(clases).toEqual(expect.arrayContaining(["toque", "border", "border-alerta", "text-alerta"]));
    expect(clases.filter((c) => /(^|:)bg-/.test(c))).toEqual([]);
  });

  it("el texto en alerta se lee sobre los tres fondos en los cinco estilos", () => {
    expect(estilos).toHaveLength(5);
    for (const e of estilos) {
      const pares = evaluarContraste(
        e.colores as Record<TokenColor, string>,
        e.contraste as "normal" | "alto",
      ).filter((r) => r.par.tipo === "directo" && r.par.texto === "alerta");
      expect(pares).toHaveLength(3);
      expect(pares.filter((r) => !r.cumple)).toEqual([]);
    }
  });
});

describe("movimiento reducido", () => {
  it("todo animate-* y todo encogido al tocar va con motion-safe:", () => {
    const malas = FUENTES.filter((f) => !SIN_USO.includes(f.rel) && f.rel !== APAGADO).flatMap((f) =>
      palabras(f.texto)
        .filter((p) => /(^|:)animate-(?!none)|active:-?scale-/.test(p) && !p.includes("motion-safe:"))
        .map((p) => `${f.rel}: ${p}`),
    );
    expect(malas).toEqual([]);
  });

  it("el interruptor del contacto se desplaza con transform, no con left", () => {
    const texto = leer("src/components/circulo/PanelCirculo.tsx");
    expect(texto).not.toContain("transition-all");
    expect(texto).toContain("motion-safe:transition-transform");
    expect(texto).toContain('contacto.compartiendo ? "translate-x-5" : "translate-x-0"');
  });
});

it("los alias de ejemplo y de demostración tienen la forma vecino-NNNN-NNNN (ADR-109)", () => {
  expect(leer("src/app/landing/page.tsx")).toContain("vecino-1234-5678");
  const malas = FUENTES.filter((f) => /vecin[oa]-\d{4}(?!-\d{4})|vecina-\d/.test(f.texto)).map((f) => f.rel);
  expect(malas).toEqual([]);
});
