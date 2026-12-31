import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const raiz = join(process.cwd(), "src");
const fuentes = readdirSync(raiz, { recursive: true, encoding: "utf8" })
  .map((r) => r.replace(/\\/g, "/"))
  .filter((r) => /\.tsx?$/.test(r) && !r.includes(".test."));
const leer = (ruta: string) => readFileSync(join(raiz, ruta), "utf8").replace(/\r\n/g, "\n");
const hook = "components/acceso/useEntrarConGoogle.ts";

describe("salir a Google (V2-154)", () => {
  it("todos los botones salen por el mismo sitio: ninguno deja anotado el aviso de una salida anterior", () => {
    const llaman = fuentes.filter((r) => /\bsignIn\("google"/.test(leer(r)));
    expect(llaman).toEqual([hook]);
    expect(leer(hook)).toMatch(/if \(idReporte === undefined\) olvidarSalida\(almacen\);\s*else anotarSalida\(almacen, idReporte/);
  });

  it("solo la ficha de un aviso dice a cuál volver", () => {
    const conAviso = fuentes.filter((r) => /\bentrar\([^)\n]*(\([^)]*\))?[^)\n]*, /.test(leer(r)));
    expect(conAviso).toEqual(["components/acceso/EntrarParaSeguir.tsx"]);
  });

  it("con «Atrás» desde Google, el botón se puede volver a tocar", () => {
    expect(leer(hook)).toContain('window.addEventListener("pageshow", alVolver);');
  });
});
