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

  it("si Google no se abre, todos los botones lo dicen al lado y recuperan el foco (VS-72)", () => {
    const usan = fuentes.filter((r) => /= useEntrarConGoogle\(\)/.test(leer(r)));
    expect(usan).toHaveLength(8);
    for (const ruta of usan) {
      const f = leer(ruta);
      const propio = f.includes("<FalloDeGoogle fallo={fallo} ref={aviso}") && f.includes("ref={boton}");
      expect(propio || /<BotonDeGoogle\s+\{\.\.\.salida\}/.test(f), ruta).toBe(true);
    }
    expect(leer(hook)).toContain('signIn("google", { redirect: false, redirectTo: destino })');
  });

  it("un intento nuevo quita el motivo del anterior", () => {
    expect(leer(hook)).toContain("olvidarErrorAnterior?.();");
    expect(leer("components/acceso/PuertaAcceso.tsx")).toMatch(/setError\(null\);\s*entrar\(pathname\);/);
    expect(leer("components/cuenta/AccesoGoogle.tsx")).toMatch(/setErrorAcceso\(null\);\s*entrar\("\/cuenta"\);/);
  });

  it("con «Atrás» desde Google, el botón se puede volver a tocar", () => {
    expect(leer(hook)).toContain('window.addEventListener("pageshow", alVolver);');
  });
});
