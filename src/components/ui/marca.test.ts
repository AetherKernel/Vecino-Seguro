import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import manifest from "@/app/manifest";
import { archivos } from "@/textos-visibles.test.util";

/** El logo oficial es el Hexágono Farola del núcleo (ADR-129): se usa tal cual y el escudo no vuelve. */
const RAIZ = process.cwd();
const NUCLEO = "docs/design-system/marca/logo";
const leer = (ruta: string) => readFileSync(join(RAIZ, ruta), "utf8");

describe("logo oficial (ADR-129)", () => {
  it("los SVG de la app son idénticos a los del núcleo", () => {
    expect(readdirSync(join(RAIZ, NUCLEO)).filter((f) => f.endsWith(".svg"))).toHaveLength(8);
    for (const f of readdirSync(join(RAIZ, "public/marca"))) {
      expect(leer(`public/marca/${f}`), f).toBe(leer(`${NUCLEO}/${f}`));
    }
  });

  it("el icono de la pestaña es el isotipo negativo oficial con un solo fondo #0f1729 detrás", () => {
    for (const f of ["src/app/icon.svg", "public/icono.svg"]) {
      const [antes, despues, ...mas] = leer(f).split(/<rect\b[^>]*fill="#0f1729"\/>/);
      expect(mas, f).toEqual([]);
      // Quitado ese fondo, el dibujo es el del núcleo, y el fondo va primero: debajo de todo.
      expect(`${antes}${despues}`, f).toBe(leer(`${NUCLEO}/simbolo-negativo.svg`));
      expect(antes, f).toMatch(/<\/title>$/);
    }
  });

  it("ninguna pantalla usa el escudo", () => {
    const con = [...archivos(join(RAIZ, "src"))].filter((f) => /nombre="escudo"|escudo: \(/.test(readFileSync(f, "utf8")));
    expect(con).toEqual([]);
  });

  it("donde va la marca, va el isotipo, de 24 px o más y con el nombre escrito al lado", () => {
    for (const f of ["src/app/page.tsx", "src/app/landing/page.tsx", "src/components/navegacion/BarraPestanas.tsx"]) {
      const m = leer(f).match(/<SimboloMarca className="h-(\d+) w-(\d+)" \/>\s*<(?:p|span)[^>]*>\s*Vecino Seguro/);
      expect(m, f).not.toBeNull();
      expect(m![1], f).toBe(m![2]);
      expect(Number(m![1]) * 4, f).toBeGreaterThanOrEqual(24);
      // Resguardo: la mitad de la altura entre el isotipo y el nombre.
      const hueco = leer(f).slice(0, m!.index).match(/gap-([\d.]+)[^<]*"(?:[^<]*)$/)?.[1];
      expect(Number(hueco) * 4, f).toBeGreaterThanOrEqual((Number(m![1]) * 4) / 2);
    }
    expect(leer("src/components/acceso/PuertaAcceso.tsx")).toContain("<SimboloMarca className=");
  });

  it("no se repite: arriba en el celular, en la barra lateral desde `md`", () => {
    for (const f of ["src/app/page.tsx", "src/app/landing/page.tsx"])
      expect(leer(f), f).toMatch(/gap-[\d.]+ lateral:hidden">\s*<SimboloMarca/);
    expect(leer("src/components/navegacion/BarraPestanas.tsx")).toMatch(/hidden items-center[^"]* lateral:flex">\s*<SimboloMarca/);
  });

  it("sobre fondo oscuro va la versión negativa y sobre claro, la positiva", () => {
    const css = leer("src/app/globals.css");
    expect(css).toMatch(/\.simbolo-marca \{[^}]*url\("\/marca\/simbolo-negativo\.svg"\)/);
    expect(css).toMatch(/\[data-esquema="claro"\] \.simbolo-marca \{[^}]*url\("\/marca\/simbolo-positivo\.svg"\)/);
    expect(leer("src/app/opengraph-image.tsx")).toContain("public/marca/simbolo-negativo.svg");
  });

  it("ninguna pantalla carga como imagen el logotipo con texto: saldría con otra letra", () => {
    const con = [...archivos(join(RAIZ, "src"))].filter((f) => /logo-(bn-)?(negativo|positivo)\.svg/.test(readFileSync(f, "utf8")));
    expect(con).toEqual([]);
  });

  it("los iconos PNG del manifest existen y miden lo que dicen", () => {
    const png = (manifest().icons ?? []).filter((i) => i.type === "image/png");
    expect(png.length).toBeGreaterThanOrEqual(3);
    for (const i of png) {
      const b = readFileSync(join(RAIZ, `public${i.src}`));
      expect(i.sizes, i.src).toBe(`${b.readUInt32BE(16)}x${b.readUInt32BE(20)}`);
    }
  });

  it("Android recorta un icono hecho para eso, no el normal", () => {
    const iconos = manifest().icons ?? [];
    const deRecorte = iconos.filter((i) => i.purpose === "maskable").map((i) => i.src);
    expect(deRecorte).toEqual(["/icono-maskable-512.png"]);
    expect(iconos.filter((i) => i.purpose !== "maskable").map((i) => i.src)).not.toContain(deRecorte[0]);
    expect(leer("android/twa-manifest.json")).toMatch(/"maskableIconUrl": "[^"]+\/icono-maskable-512\.png"/);
  });
});
