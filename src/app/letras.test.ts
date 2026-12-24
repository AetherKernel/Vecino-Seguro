import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const leer = (ruta: string) => readFileSync(join(process.cwd(), ruta), "utf8");
const letras = leer("src/app/letras.ts");
const css = leer("src/app/globals.css");

describe("Letras del núcleo (ADR-134)", () => {
  it("cada archivo está en el repo con su licencia OFL", () => {
    const archivos = [...letras.matchAll(/src: "\.\/(letras\/[^"]+\.woff2)"/g)].map((m) => m[1]!);
    expect(archivos).toHaveLength(3);
    for (const a of archivos) expect(existsSync(join(process.cwd(), "src/app", a)), a).toBe(true);
    for (const n of ["archivo", "public-sans", "jetbrains-mono"])
      expect(leer(`src/app/letras/OFL-${n}.txt`)).toContain("SIL Open Font License, Version 1.1");
  });

  it("ninguna frena la pantalla: ni espera ni le quita el turno al CSS", () => {
    const usos = letras.split("localFont({").slice(1);
    expect(usos).toHaveLength(3);
    for (const u of usos) {
      expect(u).toContain('display: "swap"');
      expect(u).toContain("preload: false");
    }
    expect(letras).not.toContain("next/font/google");
  });

  it("el texto y los títulos tienen respaldo con medidas parecidas, y los datos no juntan signos", () => {
    for (const f of ["Texto Roboto", "Texto Arial", "Titulo Roboto", "Titulo Arial"]) {
      expect(css).toContain(`font-family: "${f}";`);
      expect(css.match(new RegExp(`--font-(sans|titulo):[^;]*"${f}"`)), f).toBeTruthy();
    }
    expect(css).toContain('--font-mono--font-feature-settings: "calt" 0;');
  });

  it("lo que se ve sin red no depende de estas letras", () => {
    expect(leer("public/sin-conexion.html")).not.toMatch(/@font-face|woff2|Public Sans/);
  });
});
