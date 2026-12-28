import { readFileSync } from "node:fs";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import {
  loQueNoSeBorra,
  textoBorradoListo,
  textoConfirmarBorrado,
  textoConfirmarBorradoTelefono,
} from "@/lib/privacidad-datos";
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
  // Las rutas («/reportes/») y los id («paso-reporte») no se leen en pantalla.
  return salida.filter((t) => !/^\/|^[a-z]+(-[a-z]+)+$/.test(t));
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
    "../components/reportar/FlujoReporte.tsx",
    "../components/circulo/PanelCirculo.tsx",
    "../components/proveedores/CirculoProvider.tsx",
    "../lib/flujo-reporte.ts",
    "../lib/registro/api.ts",
    "../lib/registro/simulado.ts",
    "../../backend/src/app.ts",
    "./borrar-cuenta/page.tsx",
    "../lib/antisybil.ts",
    "./cuenta/page.tsx",
    "./reportar/page.tsx",
    "./error.tsx",
    "./layout.tsx",
    "./opengraph-image.tsx",
    "./arquitectura/page.tsx",
    "../lib/arquitectura.ts",
  ])("%s: lo publicado es un «aviso», y lo confirmado no está «corroborado»", (ruta) => {
    expect(textos(ruta).filter((t) => /\breportes?\b|corrobora/i.test(t))).toEqual([]);
  });

  it("Arquitectura también: «reporte» queda solo en rutas y archivos (V2-144)", () => {
    const datos = leer("../data/arquitectura.json").replace(/[\w./:-]*\/[\w./:-]*/g, "");
    expect(datos.match(/.{0,40}\breportes?\b.{0,20}/gi) ?? []).toEqual([]);
  });

  it("al borrar la cuenta se habla de avisos y de denuncias", () => {
    for (const modoApi of [true, false]) {
      const todo = [
        textoConfirmarBorrado(modoApi),
        textoConfirmarBorradoTelefono(modoApi),
        textoBorradoListo("cuenta", modoApi),
        textoBorradoListo("telefono", modoApi),
        ...loQueNoSeBorra(modoApi),
      ].join(" ");
      expect(todo).not.toMatch(/reporte/i);
    }
  });

  it("lo que promete el mensaje del IGP es lo que hace la app", () => {
    expect(IGP_SIN_RESPUESTA).toContain(`otra vez en ${INTERVALO_REFRESCO_MS / 60_000} minutos`);
  });
});
