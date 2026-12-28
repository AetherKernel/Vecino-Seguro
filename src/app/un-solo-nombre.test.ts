import { readFileSync } from "node:fs";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import { INTERVALO_REFRESCO_MS } from "@/lib/sismos-compartidos";
import { IGP_SIN_RESPUESTA } from "@/lib/sismos-oficiales";

const leer = (ruta: string) => readFileSync(new URL(ruta, import.meta.url), "utf8");

/** Lo que se ve o lee el lector de pantalla: texto de JSX y frases, no nombres de código, rutas ni comentarios. */
function textos(ruta: string): string[] {
  const salida: string[] = [];
  const mirar = (n: ts.Node) => {
    if (ts.isJsxText(n)) salida.push(n.text);
    else if (ts.isTemplateHead(n) || ts.isTemplateMiddle(n) || ts.isTemplateTail(n)) salida.push(n.text);
    else if (ts.isStringLiteralLike(n) && (/\s/.test(n.text) || /^[A-ZÁÉÍÓÚ]/.test(n.text) || ts.isJsxAttribute(n.parent)))
      salida.push(n.text);
    ts.forEachChild(n, mirar);
  };
  mirar(ts.createSourceFile(ruta, leer(ruta), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX));
  return salida;
}

describe("un solo nombre para la misma cosa (VS-40)", () => {
  it.each([
    "../components/mapa/MapaReportes.tsx",
    "../components/mapa/MapaLeaflet.tsx",
    "../components/mapa/ListaDeEsquina.tsx",
    "../components/reportes/HojaDetalle.tsx",
    "../components/reportes/HojaDetalleBajoDemanda.tsx",
    "../components/cuenta/PanelCuenta.tsx",
    "../components/inicio/ResumenRed.tsx",
    "../components/inicio/PortalMapa.tsx",
    "../components/landing/VistaEventosPublica.tsx",
    "../components/cuenta/AccesoGoogle.tsx",
    "../components/navegacion/BarraPestanas.tsx",
    "../components/proveedores/AppProvider.tsx",
    "../components/reportar/CabeceraResultado.tsx",
    "../lib/antisybil.ts",
    "./cuenta/page.tsx",
    "./reportar/page.tsx",
    "./error.tsx",
  ])("%s: lo publicado es un «aviso», y lo confirmado no está «corroborado»", (ruta) => {
    expect(textos(ruta).filter((t) => /\breportes?\b|corrobora/i.test(t))).toEqual([]);
  });

  it("lo que promete el mensaje del IGP es lo que hace la app", () => {
    expect(IGP_SIN_RESPUESTA).toContain(`otra vez en ${INTERVALO_REFRESCO_MS / 60_000} minutos`);
  });
});
