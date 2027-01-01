import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CabeceraResultado } from "./reportar/CabeceraResultado";
import { Aviso, EtiquetaEstado } from "./ui/primitivos";

/** «Hecho» es siempre el verde fijo `exito`; `marca` es elegir y actuar (ADR-125). */
const leer = (rel: string) => readFileSync(join(process.cwd(), "src/components", rel), "utf8");

function fuentes(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const ruta = join(dir, n);
    if (statSync(ruta).isDirectory()) return fuentes(ruta);
    return ruta.endsWith(".tsx") ? [ruta] : [];
  });
}

/** Un check que dice «elegido» y no «hecho», o una pantalla que nadie usa. */
const CHECK_CON_MARCA = ["VistaEventosPublica.tsx"];

describe("lo hecho va en verde fijo", () => {
  it("cada lugar que dice «hecho» usa exito y no marca", () => {
    const usos: Record<string, RegExp> = {
      "ui/primitivos.tsx": /exito: "border-exito\/35 bg-exito\/10 text-exito"/,
      "ui/Etiqueta.tsx": /listo: "border-exito\/40 bg-exito\/10 text-exito"/,
      "ui/IndicadorRed.tsx": /registro\.simulado \|\| fallo\s+\? "[^"]*text-suave"\s+: "border-exito\/40 bg-exito\/10 text-exito"/,
      "reportes/TarjetaReporte.tsx": /bg-exito\/12[^"]*text-exito">\s*<Icono nombre="check"/,
      "reportar/FlujoReporte.tsx": /hecha\s+\? "border-exito bg-exito text-sobre-exito"\s+: activa\s+\? "border-marca text-marca"/,
      "sismos/AlarmaSismo.tsx": /text-exito">\s*<Icono nombre="check"[^>]*>\s*Gracias/,
      "sismos/ListaSismos.tsx": /nombre="check"[^>]*text-exito/,
      "circulo/PanelCirculo.tsx": /en_linea: "text-exito"/,
      "cuenta/EditorEstilo.tsx": /text-exito">\s*Todo se lee bien/,
      "arquitectura/PanelArquitectura.tsx": /t: "listas", clase: "text-exito"/,
    };
    for (const [rel, patron] of Object.entries(usos)) expect(leer(rel), rel).toMatch(patron);
  });

  it("ningún icono de check va con el color de la marca", () => {
    const malas = fuentes(join(process.cwd(), "src"))
      .filter((r) => !CHECK_CON_MARCA.some((n) => r.endsWith(n)))
      .filter((r) => /nombre="check"[^>]*text-marca/.test(readFileSync(r, "utf8")));
    expect(malas).toEqual([]);
  });

  it("nunca depende solo del color: lleva icono o texto", () => {
    const aviso = renderToStaticMarkup(createElement(Aviso, { tono: "exito", icono: "check" } as Parameters<typeof Aviso>[0], "Listo"));
    expect(aviso).toContain("<svg");
    expect(aviso).toContain("Listo");
    expect(renderToStaticMarkup(createElement(EtiquetaEstado, { estado: "listo" }))).toContain(">Listo<");
    const cabecera = renderToStaticMarkup(createElement(CabeceraResultado, { soloLocal: false, zonaNombre: "Lima" }));
    expect(cabecera).toContain("<svg");
    expect(cabecera).toContain("Aviso publicado");
    // Todo `Aviso` de éxito que se use en la app lleva su icono.
    for (const r of fuentes(join(process.cwd(), "src"))) {
      for (const m of readFileSync(r, "utf8").matchAll(/<Aviso tono="exito"[^>]*>/g)) expect(m[0], r).toContain("icono=");
    }
  });
});
